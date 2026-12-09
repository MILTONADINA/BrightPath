//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_contribution_accept_request_dto.g.dart';

/// AlumniContributionAcceptRequestDto
///
/// Properties:
/// * [relationshipVersionId] - Current principal-to-alumnus relationship version
/// * [intentId] - Client intent identifier for idempotent replay (engagement: a UUID)
/// * [expectedVersion] - Version the caller last saw (in-kind: acceptance version; engagement: transition version; 0 before the first)
/// * [scheduledAt] - Engagement only: the agreed service instant (ISO 8601 with offset). Refused for in-kind records.
@BuiltValue()
abstract class AlumniContributionAcceptRequestDto
    implements
        Built<
          AlumniContributionAcceptRequestDto,
          AlumniContributionAcceptRequestDtoBuilder
        > {
  /// Current principal-to-alumnus relationship version
  @BuiltValueField(wireName: r'relationship_version_id')
  String get relationshipVersionId;

  /// Client intent identifier for idempotent replay (engagement: a UUID)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Version the caller last saw (in-kind: acceptance version; engagement: transition version; 0 before the first)
  @BuiltValueField(wireName: r'expected_version')
  num? get expectedVersion;

  /// Engagement only: the agreed service instant (ISO 8601 with offset). Refused for in-kind records.
  @BuiltValueField(wireName: r'scheduled_at')
  DateTime? get scheduledAt;

  AlumniContributionAcceptRequestDto._();

  factory AlumniContributionAcceptRequestDto([
    void updates(AlumniContributionAcceptRequestDtoBuilder b),
  ]) = _$AlumniContributionAcceptRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniContributionAcceptRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniContributionAcceptRequestDto> get serializer =>
      _$AlumniContributionAcceptRequestDtoSerializer();
}

class _$AlumniContributionAcceptRequestDtoSerializer
    implements PrimitiveSerializer<AlumniContributionAcceptRequestDto> {
  @override
  final Iterable<Type> types = const [
    AlumniContributionAcceptRequestDto,
    _$AlumniContributionAcceptRequestDto,
  ];

  @override
  final String wireName = r'AlumniContributionAcceptRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniContributionAcceptRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'relationship_version_id';
    yield serializers.serialize(
      object.relationshipVersionId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.expectedVersion != null) {
      yield r'expected_version';
      yield serializers.serialize(
        object.expectedVersion,
        specifiedType: const FullType(num),
      );
    }
    if (object.scheduledAt != null) {
      yield r'scheduled_at';
      yield serializers.serialize(
        object.scheduledAt,
        specifiedType: const FullType(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniContributionAcceptRequestDto object, {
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
    required AlumniContributionAcceptRequestDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'relationship_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.relationshipVersionId = valueDes;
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
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'scheduled_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.scheduledAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniContributionAcceptRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniContributionAcceptRequestDtoBuilder();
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
