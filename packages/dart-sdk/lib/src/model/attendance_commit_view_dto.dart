//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'attendance_commit_view_dto.g.dart';

/// AttendanceCommitViewDto
///
/// Properties:
/// * [commitId]
/// * [sessionId]
/// * [intentId]
/// * [effectId]
/// * [baseRosterVersion]
/// * [policyVersionId]
/// * [entryCount]
/// * [status]
/// * [committedAt]
@BuiltValue()
abstract class AttendanceCommitViewDto
    implements Built<AttendanceCommitViewDto, AttendanceCommitViewDtoBuilder> {
  @BuiltValueField(wireName: r'commit_id')
  String get commitId;

  @BuiltValueField(wireName: r'session_id')
  String get sessionId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'effect_id')
  String get effectId;

  @BuiltValueField(wireName: r'base_roster_version')
  int get baseRosterVersion;

  @BuiltValueField(wireName: r'policy_version_id')
  String get policyVersionId;

  @BuiltValueField(wireName: r'entry_count')
  int get entryCount;

  @BuiltValueField(wireName: r'status')
  AttendanceCommitViewDtoStatusEnum get status;
  // enum statusEnum {  committed,  };

  @BuiltValueField(wireName: r'committed_at')
  DateTime get committedAt;

  AttendanceCommitViewDto._();

  factory AttendanceCommitViewDto([
    void updates(AttendanceCommitViewDtoBuilder b),
  ]) = _$AttendanceCommitViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AttendanceCommitViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AttendanceCommitViewDto> get serializer =>
      _$AttendanceCommitViewDtoSerializer();
}

class _$AttendanceCommitViewDtoSerializer
    implements PrimitiveSerializer<AttendanceCommitViewDto> {
  @override
  final Iterable<Type> types = const [
    AttendanceCommitViewDto,
    _$AttendanceCommitViewDto,
  ];

  @override
  final String wireName = r'AttendanceCommitViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AttendanceCommitViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'commit_id';
    yield serializers.serialize(
      object.commitId,
      specifiedType: const FullType(String),
    );
    yield r'session_id';
    yield serializers.serialize(
      object.sessionId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'effect_id';
    yield serializers.serialize(
      object.effectId,
      specifiedType: const FullType(String),
    );
    yield r'base_roster_version';
    yield serializers.serialize(
      object.baseRosterVersion,
      specifiedType: const FullType(int),
    );
    yield r'policy_version_id';
    yield serializers.serialize(
      object.policyVersionId,
      specifiedType: const FullType(String),
    );
    yield r'entry_count';
    yield serializers.serialize(
      object.entryCount,
      specifiedType: const FullType(int),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(AttendanceCommitViewDtoStatusEnum),
    );
    yield r'committed_at';
    yield serializers.serialize(
      object.committedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AttendanceCommitViewDto object, {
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
    required AttendanceCommitViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'commit_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.commitId = valueDes;
          break;
        case r'session_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sessionId = valueDes;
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
        case r'effect_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectId = valueDes;
          break;
        case r'base_roster_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.baseRosterVersion = valueDes;
          break;
        case r'policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyVersionId = valueDes;
          break;
        case r'entry_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.entryCount = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AttendanceCommitViewDtoStatusEnum,
                    ),
                  )
                  as AttendanceCommitViewDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'committed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.committedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AttendanceCommitViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AttendanceCommitViewDtoBuilder();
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

class AttendanceCommitViewDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'committed')
  static const AttendanceCommitViewDtoStatusEnum committed =
      _$attendanceCommitViewDtoStatusEnum_committed;

  static Serializer<AttendanceCommitViewDtoStatusEnum> get serializer =>
      _$attendanceCommitViewDtoStatusEnumSerializer;

  const AttendanceCommitViewDtoStatusEnum._(String name) : super(name);

  static BuiltSet<AttendanceCommitViewDtoStatusEnum> get values =>
      _$attendanceCommitViewDtoStatusEnumValues;
  static AttendanceCommitViewDtoStatusEnum valueOf(String name) =>
      _$attendanceCommitViewDtoStatusEnumValueOf(name);
}
