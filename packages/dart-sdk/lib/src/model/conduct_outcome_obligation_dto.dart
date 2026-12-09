//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_outcome_obligation_dto.g.dart';

/// ConductOutcomeObligationDto
///
/// Properties:
/// * [obligationId]
/// * [outcomeId]
/// * [obligationKind]
/// * [linkedRecordId]
/// * [approvedBy]
/// * [createdAt]
/// * [replayed] - True when an identical intent was replayed
@BuiltValue()
abstract class ConductOutcomeObligationDto
    implements
        Built<ConductOutcomeObligationDto, ConductOutcomeObligationDtoBuilder> {
  @BuiltValueField(wireName: r'obligation_id')
  String get obligationId;

  @BuiltValueField(wireName: r'outcome_id')
  String get outcomeId;

  @BuiltValueField(wireName: r'obligation_kind')
  ConductOutcomeObligationDtoObligationKindEnum get obligationKind;
  // enum obligationKindEnum {  support,  financial,  };

  @BuiltValueField(wireName: r'linked_record_id')
  String get linkedRecordId;

  @BuiltValueField(wireName: r'approved_by')
  String get approvedBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  /// True when an identical intent was replayed
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  ConductOutcomeObligationDto._();

  factory ConductOutcomeObligationDto([
    void updates(ConductOutcomeObligationDtoBuilder b),
  ]) = _$ConductOutcomeObligationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductOutcomeObligationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductOutcomeObligationDto> get serializer =>
      _$ConductOutcomeObligationDtoSerializer();
}

class _$ConductOutcomeObligationDtoSerializer
    implements PrimitiveSerializer<ConductOutcomeObligationDto> {
  @override
  final Iterable<Type> types = const [
    ConductOutcomeObligationDto,
    _$ConductOutcomeObligationDto,
  ];

  @override
  final String wireName = r'ConductOutcomeObligationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductOutcomeObligationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'obligation_id';
    yield serializers.serialize(
      object.obligationId,
      specifiedType: const FullType(String),
    );
    yield r'outcome_id';
    yield serializers.serialize(
      object.outcomeId,
      specifiedType: const FullType(String),
    );
    yield r'obligation_kind';
    yield serializers.serialize(
      object.obligationKind,
      specifiedType: const FullType(
        ConductOutcomeObligationDtoObligationKindEnum,
      ),
    );
    yield r'linked_record_id';
    yield serializers.serialize(
      object.linkedRecordId,
      specifiedType: const FullType(String),
    );
    yield r'approved_by';
    yield serializers.serialize(
      object.approvedBy,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductOutcomeObligationDto object, {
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
    required ConductOutcomeObligationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'obligation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.obligationId = valueDes;
          break;
        case r'outcome_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.outcomeId = valueDes;
          break;
        case r'obligation_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ConductOutcomeObligationDtoObligationKindEnum,
                    ),
                  )
                  as ConductOutcomeObligationDtoObligationKindEnum;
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
        case r'approved_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.approvedBy = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductOutcomeObligationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductOutcomeObligationDtoBuilder();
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

class ConductOutcomeObligationDtoObligationKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'support')
  static const ConductOutcomeObligationDtoObligationKindEnum support =
      _$conductOutcomeObligationDtoObligationKindEnum_support;
  @BuiltValueEnumConst(wireName: r'financial')
  static const ConductOutcomeObligationDtoObligationKindEnum financial =
      _$conductOutcomeObligationDtoObligationKindEnum_financial;

  static Serializer<ConductOutcomeObligationDtoObligationKindEnum>
  get serializer => _$conductOutcomeObligationDtoObligationKindEnumSerializer;

  const ConductOutcomeObligationDtoObligationKindEnum._(String name)
    : super(name);

  static BuiltSet<ConductOutcomeObligationDtoObligationKindEnum> get values =>
      _$conductOutcomeObligationDtoObligationKindEnumValues;
  static ConductOutcomeObligationDtoObligationKindEnum valueOf(String name) =>
      _$conductOutcomeObligationDtoObligationKindEnumValueOf(name);
}
