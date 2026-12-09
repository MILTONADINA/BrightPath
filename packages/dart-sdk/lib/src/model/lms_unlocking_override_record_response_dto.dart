//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_unlocking_override_record_response_dto.g.dart';

/// LmsUnlockingOverrideRecordResponseDto
///
/// Properties:
/// * [id]
/// * [kind]
/// * [moduleId]
/// * [learnerId] - Learner profile (completion overrides only).
/// * [correctedVersion] - Corrected graph or completion-evidence version.
/// * [reason]
/// * [actorId] - Who recorded the override.
/// * [supersedesId] - The earlier override this one supersedes, if any.
/// * [createdAt]
@BuiltValue()
abstract class LmsUnlockingOverrideRecordResponseDto
    implements
        Built<
          LmsUnlockingOverrideRecordResponseDto,
          LmsUnlockingOverrideRecordResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'kind')
  LmsUnlockingOverrideRecordResponseDtoKindEnum get kind;
  // enum kindEnum {  prerequisite,  completion,  };

  @BuiltValueField(wireName: r'module_id')
  String get moduleId;

  /// Learner profile (completion overrides only).
  @BuiltValueField(wireName: r'learner_id')
  String? get learnerId;

  /// Corrected graph or completion-evidence version.
  @BuiltValueField(wireName: r'corrected_version')
  num get correctedVersion;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Who recorded the override.
  @BuiltValueField(wireName: r'actor_id')
  String get actorId;

  /// The earlier override this one supersedes, if any.
  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  LmsUnlockingOverrideRecordResponseDto._();

  factory LmsUnlockingOverrideRecordResponseDto([
    void updates(LmsUnlockingOverrideRecordResponseDtoBuilder b),
  ]) = _$LmsUnlockingOverrideRecordResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsUnlockingOverrideRecordResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsUnlockingOverrideRecordResponseDto> get serializer =>
      _$LmsUnlockingOverrideRecordResponseDtoSerializer();
}

class _$LmsUnlockingOverrideRecordResponseDtoSerializer
    implements PrimitiveSerializer<LmsUnlockingOverrideRecordResponseDto> {
  @override
  final Iterable<Type> types = const [
    LmsUnlockingOverrideRecordResponseDto,
    _$LmsUnlockingOverrideRecordResponseDto,
  ];

  @override
  final String wireName = r'LmsUnlockingOverrideRecordResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsUnlockingOverrideRecordResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(
        LmsUnlockingOverrideRecordResponseDtoKindEnum,
      ),
    );
    yield r'module_id';
    yield serializers.serialize(
      object.moduleId,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield object.learnerId == null
        ? null
        : serializers.serialize(
            object.learnerId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'corrected_version';
    yield serializers.serialize(
      object.correctedVersion,
      specifiedType: const FullType(num),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'actor_id';
    yield serializers.serialize(
      object.actorId,
      specifiedType: const FullType(String),
    );
    yield r'supersedes_id';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsUnlockingOverrideRecordResponseDto object, {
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
    required LmsUnlockingOverrideRecordResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsUnlockingOverrideRecordResponseDtoKindEnum,
                    ),
                  )
                  as LmsUnlockingOverrideRecordResponseDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'module_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.moduleId = valueDes;
          break;
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.learnerId = valueDes;
          break;
        case r'corrected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.correctedVersion = valueDes;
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
        case r'actor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.actorId = valueDes;
          break;
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsUnlockingOverrideRecordResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsUnlockingOverrideRecordResponseDtoBuilder();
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

class LmsUnlockingOverrideRecordResponseDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'prerequisite')
  static const LmsUnlockingOverrideRecordResponseDtoKindEnum prerequisite =
      _$lmsUnlockingOverrideRecordResponseDtoKindEnum_prerequisite;
  @BuiltValueEnumConst(wireName: r'completion')
  static const LmsUnlockingOverrideRecordResponseDtoKindEnum completion =
      _$lmsUnlockingOverrideRecordResponseDtoKindEnum_completion;

  static Serializer<LmsUnlockingOverrideRecordResponseDtoKindEnum>
  get serializer => _$lmsUnlockingOverrideRecordResponseDtoKindEnumSerializer;

  const LmsUnlockingOverrideRecordResponseDtoKindEnum._(String name)
    : super(name);

  static BuiltSet<LmsUnlockingOverrideRecordResponseDtoKindEnum> get values =>
      _$lmsUnlockingOverrideRecordResponseDtoKindEnumValues;
  static LmsUnlockingOverrideRecordResponseDtoKindEnum valueOf(String name) =>
      _$lmsUnlockingOverrideRecordResponseDtoKindEnumValueOf(name);
}
