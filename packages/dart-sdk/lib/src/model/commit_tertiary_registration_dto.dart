//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'commit_tertiary_registration_dto.g.dart';

/// CommitTertiaryRegistrationDto
///
/// Properties:
/// * [intentId] - Idempotency key for this commit intent
/// * [studentId]
/// * [academicYearId]
/// * [semester]
/// * [baseVersion] - Number of registration aggregates the caller validated against for this learner, year and semester
/// * [offeringIds] - Course offerings requested together; all_or_none decides whether a full course refuses the whole intent
/// * [allOrNone] - Explicit all-or-none flag (FR-008). true: any full course returns 409 with per-course diagnostics and commits nothing. false: only courses with a free seat commit and every requested course gets a persisted per-course outcome, so a partial schedule never reads as complete.
@BuiltValue()
abstract class CommitTertiaryRegistrationDto
    implements
        Built<
          CommitTertiaryRegistrationDto,
          CommitTertiaryRegistrationDtoBuilder
        > {
  /// Idempotency key for this commit intent
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  @BuiltValueField(wireName: r'semester')
  num get semester;

  /// Number of registration aggregates the caller validated against for this learner, year and semester
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// Course offerings requested together; all_or_none decides whether a full course refuses the whole intent
  @BuiltValueField(wireName: r'offering_ids')
  BuiltList<String> get offeringIds;

  /// Explicit all-or-none flag (FR-008). true: any full course returns 409 with per-course diagnostics and commits nothing. false: only courses with a free seat commit and every requested course gets a persisted per-course outcome, so a partial schedule never reads as complete.
  @BuiltValueField(wireName: r'all_or_none')
  bool get allOrNone;

  CommitTertiaryRegistrationDto._();

  factory CommitTertiaryRegistrationDto([
    void updates(CommitTertiaryRegistrationDtoBuilder b),
  ]) = _$CommitTertiaryRegistrationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommitTertiaryRegistrationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommitTertiaryRegistrationDto> get serializer =>
      _$CommitTertiaryRegistrationDtoSerializer();
}

class _$CommitTertiaryRegistrationDtoSerializer
    implements PrimitiveSerializer<CommitTertiaryRegistrationDto> {
  @override
  final Iterable<Type> types = const [
    CommitTertiaryRegistrationDto,
    _$CommitTertiaryRegistrationDto,
  ];

  @override
  final String wireName = r'CommitTertiaryRegistrationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommitTertiaryRegistrationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'academic_year_id';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
    yield r'semester';
    yield serializers.serialize(
      object.semester,
      specifiedType: const FullType(num),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'offering_ids';
    yield serializers.serialize(
      object.offeringIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'all_or_none';
    yield serializers.serialize(
      object.allOrNone,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommitTertiaryRegistrationDto object, {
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
    required CommitTertiaryRegistrationDtoBuilder result,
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
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'academic_year_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.academicYearId = valueDes;
          break;
        case r'semester':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.semester = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'offering_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.offeringIds.replace(valueDes);
          break;
        case r'all_or_none':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.allOrNone = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommitTertiaryRegistrationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommitTertiaryRegistrationDtoBuilder();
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
