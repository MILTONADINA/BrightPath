//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_outcome_obligation_create_dto.g.dart';

/// ConductOutcomeObligationCreateDto
///
/// Properties:
/// * [intentId] - Stable client intent id; a replay yields one link
/// * [obligationKind] - 'financial' is disabled and refused before any write
/// * [linkedRecordId] - The linked record: a counseling session id for a support obligation
/// * [reason] - Reason for the linked obligation
@BuiltValue()
abstract class ConductOutcomeObligationCreateDto
    implements
        Built<
          ConductOutcomeObligationCreateDto,
          ConductOutcomeObligationCreateDtoBuilder
        > {
  /// Stable client intent id; a replay yields one link
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// 'financial' is disabled and refused before any write
  @BuiltValueField(wireName: r'obligation_kind')
  ConductOutcomeObligationCreateDtoObligationKindEnum get obligationKind;
  // enum obligationKindEnum {  support,  financial,  };

  /// The linked record: a counseling session id for a support obligation
  @BuiltValueField(wireName: r'linked_record_id')
  String get linkedRecordId;

  /// Reason for the linked obligation
  @BuiltValueField(wireName: r'reason')
  String get reason;

  ConductOutcomeObligationCreateDto._();

  factory ConductOutcomeObligationCreateDto([
    void updates(ConductOutcomeObligationCreateDtoBuilder b),
  ]) = _$ConductOutcomeObligationCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductOutcomeObligationCreateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductOutcomeObligationCreateDto> get serializer =>
      _$ConductOutcomeObligationCreateDtoSerializer();
}

class _$ConductOutcomeObligationCreateDtoSerializer
    implements PrimitiveSerializer<ConductOutcomeObligationCreateDto> {
  @override
  final Iterable<Type> types = const [
    ConductOutcomeObligationCreateDto,
    _$ConductOutcomeObligationCreateDto,
  ];

  @override
  final String wireName = r'ConductOutcomeObligationCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductOutcomeObligationCreateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'obligation_kind';
    yield serializers.serialize(
      object.obligationKind,
      specifiedType: const FullType(
        ConductOutcomeObligationCreateDtoObligationKindEnum,
      ),
    );
    yield r'linked_record_id';
    yield serializers.serialize(
      object.linkedRecordId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductOutcomeObligationCreateDto object, {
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
    required ConductOutcomeObligationCreateDtoBuilder result,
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
        case r'obligation_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ConductOutcomeObligationCreateDtoObligationKindEnum,
                    ),
                  )
                  as ConductOutcomeObligationCreateDtoObligationKindEnum;
          result.obligationKind = valueDes;
          break;
        case r'linked_record_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.linkedRecordId = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  ConductOutcomeObligationCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductOutcomeObligationCreateDtoBuilder();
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

class ConductOutcomeObligationCreateDtoObligationKindEnum extends EnumClass {
  /// 'financial' is disabled and refused before any write
  @BuiltValueEnumConst(wireName: r'support')
  static const ConductOutcomeObligationCreateDtoObligationKindEnum support =
      _$conductOutcomeObligationCreateDtoObligationKindEnum_support;

  /// 'financial' is disabled and refused before any write
  @BuiltValueEnumConst(wireName: r'financial')
  static const ConductOutcomeObligationCreateDtoObligationKindEnum financial =
      _$conductOutcomeObligationCreateDtoObligationKindEnum_financial;

  static Serializer<ConductOutcomeObligationCreateDtoObligationKindEnum>
  get serializer =>
      _$conductOutcomeObligationCreateDtoObligationKindEnumSerializer;

  const ConductOutcomeObligationCreateDtoObligationKindEnum._(String name)
    : super(name);

  static BuiltSet<ConductOutcomeObligationCreateDtoObligationKindEnum>
  get values => _$conductOutcomeObligationCreateDtoObligationKindEnumValues;
  static ConductOutcomeObligationCreateDtoObligationKindEnum valueOf(
    String name,
  ) => _$conductOutcomeObligationCreateDtoObligationKindEnumValueOf(name);
}
