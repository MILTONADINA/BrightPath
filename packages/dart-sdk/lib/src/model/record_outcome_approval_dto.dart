//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_outcome_approval_dto.g.dart';

/// RecordOutcomeApprovalDto
///
/// Properties:
/// * [organizationId] - Leaf school (ADR-006).
/// * [intentId]
/// * [outcome]
/// * [scope] - A family scope is recorded but never approves an outcome.
/// * [status]
@BuiltValue()
abstract class RecordOutcomeApprovalDto
    implements
        Built<RecordOutcomeApprovalDto, RecordOutcomeApprovalDtoBuilder> {
  /// Leaf school (ADR-006).
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'outcome')
  RecordOutcomeApprovalDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  registration,  research,  transcript,  exams,  tvet_competency,  };

  /// A family scope is recorded but never approves an outcome.
  @BuiltValueField(wireName: r'scope')
  RecordOutcomeApprovalDtoScopeEnum get scope;
  // enum scopeEnum {  outcome,  family,  };

  @BuiltValueField(wireName: r'status')
  RecordOutcomeApprovalDtoStatusEnum get status;
  // enum statusEnum {  approved,  revoked,  };

  RecordOutcomeApprovalDto._();

  factory RecordOutcomeApprovalDto([
    void updates(RecordOutcomeApprovalDtoBuilder b),
  ]) = _$RecordOutcomeApprovalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordOutcomeApprovalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordOutcomeApprovalDto> get serializer =>
      _$RecordOutcomeApprovalDtoSerializer();
}

class _$RecordOutcomeApprovalDtoSerializer
    implements PrimitiveSerializer<RecordOutcomeApprovalDto> {
  @override
  final Iterable<Type> types = const [
    RecordOutcomeApprovalDto,
    _$RecordOutcomeApprovalDto,
  ];

  @override
  final String wireName = r'RecordOutcomeApprovalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordOutcomeApprovalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(RecordOutcomeApprovalDtoOutcomeEnum),
    );
    yield r'scope';
    yield serializers.serialize(
      object.scope,
      specifiedType: const FullType(RecordOutcomeApprovalDtoScopeEnum),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(RecordOutcomeApprovalDtoStatusEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordOutcomeApprovalDto object, {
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
    required RecordOutcomeApprovalDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordOutcomeApprovalDtoOutcomeEnum,
                    ),
                  )
                  as RecordOutcomeApprovalDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'scope':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordOutcomeApprovalDtoScopeEnum,
                    ),
                  )
                  as RecordOutcomeApprovalDtoScopeEnum;
          result.scope = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordOutcomeApprovalDtoStatusEnum,
                    ),
                  )
                  as RecordOutcomeApprovalDtoStatusEnum;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordOutcomeApprovalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordOutcomeApprovalDtoBuilder();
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

class RecordOutcomeApprovalDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'registration')
  static const RecordOutcomeApprovalDtoOutcomeEnum registration =
      _$recordOutcomeApprovalDtoOutcomeEnum_registration;
  @BuiltValueEnumConst(wireName: r'research')
  static const RecordOutcomeApprovalDtoOutcomeEnum research =
      _$recordOutcomeApprovalDtoOutcomeEnum_research;
  @BuiltValueEnumConst(wireName: r'transcript')
  static const RecordOutcomeApprovalDtoOutcomeEnum transcript =
      _$recordOutcomeApprovalDtoOutcomeEnum_transcript;
  @BuiltValueEnumConst(wireName: r'exams')
  static const RecordOutcomeApprovalDtoOutcomeEnum exams =
      _$recordOutcomeApprovalDtoOutcomeEnum_exams;
  @BuiltValueEnumConst(wireName: r'tvet_competency')
  static const RecordOutcomeApprovalDtoOutcomeEnum tvetCompetency =
      _$recordOutcomeApprovalDtoOutcomeEnum_tvetCompetency;

  static Serializer<RecordOutcomeApprovalDtoOutcomeEnum> get serializer =>
      _$recordOutcomeApprovalDtoOutcomeEnumSerializer;

  const RecordOutcomeApprovalDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<RecordOutcomeApprovalDtoOutcomeEnum> get values =>
      _$recordOutcomeApprovalDtoOutcomeEnumValues;
  static RecordOutcomeApprovalDtoOutcomeEnum valueOf(String name) =>
      _$recordOutcomeApprovalDtoOutcomeEnumValueOf(name);
}

class RecordOutcomeApprovalDtoScopeEnum extends EnumClass {
  /// A family scope is recorded but never approves an outcome.
  @BuiltValueEnumConst(wireName: r'outcome')
  static const RecordOutcomeApprovalDtoScopeEnum outcome =
      _$recordOutcomeApprovalDtoScopeEnum_outcome;

  /// A family scope is recorded but never approves an outcome.
  @BuiltValueEnumConst(wireName: r'family')
  static const RecordOutcomeApprovalDtoScopeEnum family =
      _$recordOutcomeApprovalDtoScopeEnum_family;

  static Serializer<RecordOutcomeApprovalDtoScopeEnum> get serializer =>
      _$recordOutcomeApprovalDtoScopeEnumSerializer;

  const RecordOutcomeApprovalDtoScopeEnum._(String name) : super(name);

  static BuiltSet<RecordOutcomeApprovalDtoScopeEnum> get values =>
      _$recordOutcomeApprovalDtoScopeEnumValues;
  static RecordOutcomeApprovalDtoScopeEnum valueOf(String name) =>
      _$recordOutcomeApprovalDtoScopeEnumValueOf(name);
}

class RecordOutcomeApprovalDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'approved')
  static const RecordOutcomeApprovalDtoStatusEnum approved =
      _$recordOutcomeApprovalDtoStatusEnum_approved;
  @BuiltValueEnumConst(wireName: r'revoked')
  static const RecordOutcomeApprovalDtoStatusEnum revoked =
      _$recordOutcomeApprovalDtoStatusEnum_revoked;

  static Serializer<RecordOutcomeApprovalDtoStatusEnum> get serializer =>
      _$recordOutcomeApprovalDtoStatusEnumSerializer;

  const RecordOutcomeApprovalDtoStatusEnum._(String name) : super(name);

  static BuiltSet<RecordOutcomeApprovalDtoStatusEnum> get values =>
      _$recordOutcomeApprovalDtoStatusEnumValues;
  static RecordOutcomeApprovalDtoStatusEnum valueOf(String name) =>
      _$recordOutcomeApprovalDtoStatusEnumValueOf(name);
}
