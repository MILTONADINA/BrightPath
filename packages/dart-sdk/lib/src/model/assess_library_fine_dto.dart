//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assess_library_fine_dto.g.dart';

/// AssessLibraryFineDto
///
/// Properties:
/// * [intentId] - Client-minted idempotency intent; a retry returns the first effect
/// * [sourceKind]
/// * [sourceId]
/// * [amountMinor] - Exact integer minor units of `currency`
/// * [currency] - ISO 4217 code from the platform supported-currency catalogue (backend/src/common/iso-currency.ts); case-insensitive, normalised to upper case. An unsupported code is rejected with 400.
/// * [policyVersion] - An approved fine policy version
/// * [reason]
@BuiltValue()
abstract class AssessLibraryFineDto
    implements Built<AssessLibraryFineDto, AssessLibraryFineDtoBuilder> {
  /// Client-minted idempotency intent; a retry returns the first effect
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'source_kind')
  AssessLibraryFineDtoSourceKindEnum get sourceKind;
  // enum sourceKindEnum {  LOAN,  LOSS,  };

  @BuiltValueField(wireName: r'source_id')
  String get sourceId;

  /// Exact integer minor units of `currency`
  @BuiltValueField(wireName: r'amount_minor')
  int get amountMinor;

  /// ISO 4217 code from the platform supported-currency catalogue (backend/src/common/iso-currency.ts); case-insensitive, normalised to upper case. An unsupported code is rejected with 400.
  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// An approved fine policy version
  @BuiltValueField(wireName: r'policy_version')
  String get policyVersion;

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  AssessLibraryFineDto._();

  factory AssessLibraryFineDto([void updates(AssessLibraryFineDtoBuilder b)]) =
      _$AssessLibraryFineDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssessLibraryFineDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssessLibraryFineDto> get serializer =>
      _$AssessLibraryFineDtoSerializer();
}

class _$AssessLibraryFineDtoSerializer
    implements PrimitiveSerializer<AssessLibraryFineDto> {
  @override
  final Iterable<Type> types = const [
    AssessLibraryFineDto,
    _$AssessLibraryFineDto,
  ];

  @override
  final String wireName = r'AssessLibraryFineDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssessLibraryFineDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'source_kind';
    yield serializers.serialize(
      object.sourceKind,
      specifiedType: const FullType(AssessLibraryFineDtoSourceKindEnum),
    );
    yield r'source_id';
    yield serializers.serialize(
      object.sourceId,
      specifiedType: const FullType(String),
    );
    yield r'amount_minor';
    yield serializers.serialize(
      object.amountMinor,
      specifiedType: const FullType(int),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'policy_version';
    yield serializers.serialize(
      object.policyVersion,
      specifiedType: const FullType(String),
    );
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AssessLibraryFineDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AssessLibraryFineDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'source_kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AssessLibraryFineDtoSourceKindEnum),
          ) as AssessLibraryFineDtoSourceKindEnum;
          result.sourceKind = valueDes;
          break;
        case r'source_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sourceId = valueDes;
          break;
        case r'amount_minor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.amountMinor = valueDes;
          break;
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.currency = valueDes;
          break;
        case r'policy_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.policyVersion = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssessLibraryFineDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssessLibraryFineDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}

class AssessLibraryFineDtoSourceKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LOAN')
  static const AssessLibraryFineDtoSourceKindEnum LOAN =
      _$assessLibraryFineDtoSourceKindEnum_LOAN;
  @BuiltValueEnumConst(wireName: r'LOSS')
  static const AssessLibraryFineDtoSourceKindEnum LOSS =
      _$assessLibraryFineDtoSourceKindEnum_LOSS;

  static Serializer<AssessLibraryFineDtoSourceKindEnum> get serializer =>
      _$assessLibraryFineDtoSourceKindEnumSerializer;

  const AssessLibraryFineDtoSourceKindEnum._(String name) : super(name);

  static BuiltSet<AssessLibraryFineDtoSourceKindEnum> get values =>
      _$assessLibraryFineDtoSourceKindEnumValues;
  static AssessLibraryFineDtoSourceKindEnum valueOf(String name) =>
      _$assessLibraryFineDtoSourceKindEnumValueOf(name);
}
