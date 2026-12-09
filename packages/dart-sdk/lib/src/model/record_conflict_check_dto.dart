//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_conflict_check_dto.g.dart';

/// RecordConflictCheckDto
///
/// Properties:
/// * [incidentId] - Behavior incident (case) id
/// * [personUserId] - Person being checked (a current user of the same school)
/// * [role] - Role the check covers
/// * [conflictDeclared] - True when the person declares a conflict for this case
/// * [intentId] - Client intent identity; a replay returns the first check
@BuiltValue()
abstract class RecordConflictCheckDto
    implements Built<RecordConflictCheckDto, RecordConflictCheckDtoBuilder> {
  /// Behavior incident (case) id
  @BuiltValueField(wireName: r'incident_id')
  String get incidentId;

  /// Person being checked (a current user of the same school)
  @BuiltValueField(wireName: r'person_user_id')
  String get personUserId;

  /// Role the check covers
  @BuiltValueField(wireName: r'role')
  RecordConflictCheckDtoRoleEnum get role;
  // enum roleEnum {  investigator,  decision_maker,  appeal_reviewer,  executor,  protective_reviewer,  };

  /// True when the person declares a conflict for this case
  @BuiltValueField(wireName: r'conflict_declared')
  bool get conflictDeclared;

  /// Client intent identity; a replay returns the first check
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  RecordConflictCheckDto._();

  factory RecordConflictCheckDto([
    void updates(RecordConflictCheckDtoBuilder b),
  ]) = _$RecordConflictCheckDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordConflictCheckDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordConflictCheckDto> get serializer =>
      _$RecordConflictCheckDtoSerializer();
}

class _$RecordConflictCheckDtoSerializer
    implements PrimitiveSerializer<RecordConflictCheckDto> {
  @override
  final Iterable<Type> types = const [
    RecordConflictCheckDto,
    _$RecordConflictCheckDto,
  ];

  @override
  final String wireName = r'RecordConflictCheckDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordConflictCheckDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'incident_id';
    yield serializers.serialize(
      object.incidentId,
      specifiedType: const FullType(String),
    );
    yield r'person_user_id';
    yield serializers.serialize(
      object.personUserId,
      specifiedType: const FullType(String),
    );
    yield r'role';
    yield serializers.serialize(
      object.role,
      specifiedType: const FullType(RecordConflictCheckDtoRoleEnum),
    );
    yield r'conflict_declared';
    yield serializers.serialize(
      object.conflictDeclared,
      specifiedType: const FullType(bool),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordConflictCheckDto object, {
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
    required RecordConflictCheckDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'incident_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.incidentId = valueDes;
          break;
        case r'person_user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.personUserId = valueDes;
          break;
        case r'role':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordConflictCheckDtoRoleEnum,
                    ),
                  )
                  as RecordConflictCheckDtoRoleEnum;
          result.role = valueDes;
          break;
        case r'conflict_declared':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.conflictDeclared = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordConflictCheckDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordConflictCheckDtoBuilder();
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

class RecordConflictCheckDtoRoleEnum extends EnumClass {
  /// Role the check covers
  @BuiltValueEnumConst(wireName: r'investigator')
  static const RecordConflictCheckDtoRoleEnum investigator =
      _$recordConflictCheckDtoRoleEnum_investigator;

  /// Role the check covers
  @BuiltValueEnumConst(wireName: r'decision_maker')
  static const RecordConflictCheckDtoRoleEnum decisionMaker =
      _$recordConflictCheckDtoRoleEnum_decisionMaker;

  /// Role the check covers
  @BuiltValueEnumConst(wireName: r'appeal_reviewer')
  static const RecordConflictCheckDtoRoleEnum appealReviewer =
      _$recordConflictCheckDtoRoleEnum_appealReviewer;

  /// Role the check covers
  @BuiltValueEnumConst(wireName: r'executor')
  static const RecordConflictCheckDtoRoleEnum executor =
      _$recordConflictCheckDtoRoleEnum_executor;

  /// Role the check covers
  @BuiltValueEnumConst(wireName: r'protective_reviewer')
  static const RecordConflictCheckDtoRoleEnum protectiveReviewer =
      _$recordConflictCheckDtoRoleEnum_protectiveReviewer;

  static Serializer<RecordConflictCheckDtoRoleEnum> get serializer =>
      _$recordConflictCheckDtoRoleEnumSerializer;

  const RecordConflictCheckDtoRoleEnum._(String name) : super(name);

  static BuiltSet<RecordConflictCheckDtoRoleEnum> get values =>
      _$recordConflictCheckDtoRoleEnumValues;
  static RecordConflictCheckDtoRoleEnum valueOf(String name) =>
      _$recordConflictCheckDtoRoleEnumValueOf(name);
}
