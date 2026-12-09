//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_exception_view_dto.g.dart';

/// TimetableExceptionViewDto
///
/// Properties:
/// * [id]
/// * [versionId]
/// * [slotNoA]
/// * [slotNoB]
/// * [cohortId] - The excused cohort (resource_id)
/// * [reviewerId]
/// * [policyVersionId]
/// * [accommodationVersion]
/// * [expiresAt]
@BuiltValue()
abstract class TimetableExceptionViewDto
    implements
        Built<TimetableExceptionViewDto, TimetableExceptionViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version_id')
  String get versionId;

  @BuiltValueField(wireName: r'slot_no_a')
  int get slotNoA;

  @BuiltValueField(wireName: r'slot_no_b')
  int get slotNoB;

  /// The excused cohort (resource_id)
  @BuiltValueField(wireName: r'cohort_id')
  String get cohortId;

  @BuiltValueField(wireName: r'reviewer_id')
  String get reviewerId;

  @BuiltValueField(wireName: r'policy_version_id')
  String get policyVersionId;

  @BuiltValueField(wireName: r'accommodation_version')
  int get accommodationVersion;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  TimetableExceptionViewDto._();

  factory TimetableExceptionViewDto([
    void updates(TimetableExceptionViewDtoBuilder b),
  ]) = _$TimetableExceptionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableExceptionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableExceptionViewDto> get serializer =>
      _$TimetableExceptionViewDtoSerializer();
}

class _$TimetableExceptionViewDtoSerializer
    implements PrimitiveSerializer<TimetableExceptionViewDto> {
  @override
  final Iterable<Type> types = const [
    TimetableExceptionViewDto,
    _$TimetableExceptionViewDto,
  ];

  @override
  final String wireName = r'TimetableExceptionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableExceptionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version_id';
    yield serializers.serialize(
      object.versionId,
      specifiedType: const FullType(String),
    );
    yield r'slot_no_a';
    yield serializers.serialize(
      object.slotNoA,
      specifiedType: const FullType(int),
    );
    yield r'slot_no_b';
    yield serializers.serialize(
      object.slotNoB,
      specifiedType: const FullType(int),
    );
    yield r'cohort_id';
    yield serializers.serialize(
      object.cohortId,
      specifiedType: const FullType(String),
    );
    yield r'reviewer_id';
    yield serializers.serialize(
      object.reviewerId,
      specifiedType: const FullType(String),
    );
    yield r'policy_version_id';
    yield serializers.serialize(
      object.policyVersionId,
      specifiedType: const FullType(String),
    );
    yield r'accommodation_version';
    yield serializers.serialize(
      object.accommodationVersion,
      specifiedType: const FullType(int),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableExceptionViewDto object, {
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
    required TimetableExceptionViewDtoBuilder result,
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
        case r'version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.versionId = valueDes;
          break;
        case r'slot_no_a':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.slotNoA = valueDes;
          break;
        case r'slot_no_b':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.slotNoB = valueDes;
          break;
        case r'cohort_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortId = valueDes;
          break;
        case r'reviewer_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reviewerId = valueDes;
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
        case r'accommodation_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.accommodationVersion = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimetableExceptionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableExceptionViewDtoBuilder();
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
