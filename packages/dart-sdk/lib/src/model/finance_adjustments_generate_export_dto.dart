//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_generate_export_dto.g.dart';

/// FinanceAdjustmentsGenerateExportDto
///
/// Properties:
/// * [intentId]
/// * [kind]
/// * [asOf] - As-of time of the cohort to snapshot
/// * [purpose] - Declared purpose of the disclosure
/// * [irreversibleDisclosureAcknowledged] - Preparer acknowledges downloaded bytes cannot be recalled
@BuiltValue()
abstract class FinanceAdjustmentsGenerateExportDto
    implements
        Built<
          FinanceAdjustmentsGenerateExportDto,
          FinanceAdjustmentsGenerateExportDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'kind')
  FinanceAdjustmentsGenerateExportDtoKindEnum get kind;
  // enum kindEnum {  settlements,  };

  /// As-of time of the cohort to snapshot
  @BuiltValueField(wireName: r'as_of')
  DateTime get asOf;

  /// Declared purpose of the disclosure
  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  /// Preparer acknowledges downloaded bytes cannot be recalled
  @BuiltValueField(wireName: r'irreversible_disclosure_acknowledged')
  bool get irreversibleDisclosureAcknowledged;

  FinanceAdjustmentsGenerateExportDto._();

  factory FinanceAdjustmentsGenerateExportDto([
    void updates(FinanceAdjustmentsGenerateExportDtoBuilder b),
  ]) = _$FinanceAdjustmentsGenerateExportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsGenerateExportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsGenerateExportDto> get serializer =>
      _$FinanceAdjustmentsGenerateExportDtoSerializer();
}

class _$FinanceAdjustmentsGenerateExportDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsGenerateExportDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsGenerateExportDto,
    _$FinanceAdjustmentsGenerateExportDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsGenerateExportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsGenerateExportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(
        FinanceAdjustmentsGenerateExportDtoKindEnum,
      ),
    );
    yield r'as_of';
    yield serializers.serialize(
      object.asOf,
      specifiedType: const FullType(DateTime),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'irreversible_disclosure_acknowledged';
    yield serializers.serialize(
      object.irreversibleDisclosureAcknowledged,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsGenerateExportDto object, {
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
    required FinanceAdjustmentsGenerateExportDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceAdjustmentsGenerateExportDtoKindEnum,
                    ),
                  )
                  as FinanceAdjustmentsGenerateExportDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'as_of':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.asOf = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'irreversible_disclosure_acknowledged':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.irreversibleDisclosureAcknowledged = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceAdjustmentsGenerateExportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsGenerateExportDtoBuilder();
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

class FinanceAdjustmentsGenerateExportDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'settlements')
  static const FinanceAdjustmentsGenerateExportDtoKindEnum settlements =
      _$financeAdjustmentsGenerateExportDtoKindEnum_settlements;

  static Serializer<FinanceAdjustmentsGenerateExportDtoKindEnum>
  get serializer => _$financeAdjustmentsGenerateExportDtoKindEnumSerializer;

  const FinanceAdjustmentsGenerateExportDtoKindEnum._(String name)
    : super(name);

  static BuiltSet<FinanceAdjustmentsGenerateExportDtoKindEnum> get values =>
      _$financeAdjustmentsGenerateExportDtoKindEnumValues;
  static FinanceAdjustmentsGenerateExportDtoKindEnum valueOf(String name) =>
      _$financeAdjustmentsGenerateExportDtoKindEnumValueOf(name);
}
