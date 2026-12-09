//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_policy_response_dto.g.dart';

/// AcademicPublicationPolicyResponseDto
///
/// Properties:
/// * [moderationRequired]
/// * [appealEnabled]
/// * [appealWindowDays]
/// * [appealEvidenceMinimum]
/// * [bulkAttendanceEnabled]
/// * [bulkGradeDraftEnabled]
/// * [id]
/// * [version]
/// * [signedAt]
/// * [signedBy]
/// * [supersededAt]
@BuiltValue()
abstract class AcademicPublicationPolicyResponseDto
    implements
        Built<
          AcademicPublicationPolicyResponseDto,
          AcademicPublicationPolicyResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'moderation_required')
  bool get moderationRequired;

  @BuiltValueField(wireName: r'appeal_enabled')
  bool get appealEnabled;

  @BuiltValueField(wireName: r'appeal_window_days')
  num? get appealWindowDays;

  @BuiltValueField(wireName: r'appeal_evidence_minimum')
  num? get appealEvidenceMinimum;

  @BuiltValueField(wireName: r'bulk_attendance_enabled')
  bool get bulkAttendanceEnabled;

  @BuiltValueField(wireName: r'bulk_grade_draft_enabled')
  bool get bulkGradeDraftEnabled;

  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'signed_at')
  DateTime? get signedAt;

  @BuiltValueField(wireName: r'signed_by')
  String? get signedBy;

  @BuiltValueField(wireName: r'superseded_at')
  DateTime? get supersededAt;

  AcademicPublicationPolicyResponseDto._();

  factory AcademicPublicationPolicyResponseDto([
    void updates(AcademicPublicationPolicyResponseDtoBuilder b),
  ]) = _$AcademicPublicationPolicyResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationPolicyResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationPolicyResponseDto> get serializer =>
      _$AcademicPublicationPolicyResponseDtoSerializer();
}

class _$AcademicPublicationPolicyResponseDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationPolicyResponseDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationPolicyResponseDto,
    _$AcademicPublicationPolicyResponseDto,
  ];

  @override
  final String wireName = r'AcademicPublicationPolicyResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationPolicyResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'moderation_required';
    yield serializers.serialize(
      object.moderationRequired,
      specifiedType: const FullType(bool),
    );
    yield r'appeal_enabled';
    yield serializers.serialize(
      object.appealEnabled,
      specifiedType: const FullType(bool),
    );
    yield r'appeal_window_days';
    yield object.appealWindowDays == null
        ? null
        : serializers.serialize(
            object.appealWindowDays,
            specifiedType: const FullType.nullable(num),
          );
    yield r'appeal_evidence_minimum';
    yield object.appealEvidenceMinimum == null
        ? null
        : serializers.serialize(
            object.appealEvidenceMinimum,
            specifiedType: const FullType.nullable(num),
          );
    yield r'bulk_attendance_enabled';
    yield serializers.serialize(
      object.bulkAttendanceEnabled,
      specifiedType: const FullType(bool),
    );
    yield r'bulk_grade_draft_enabled';
    yield serializers.serialize(
      object.bulkGradeDraftEnabled,
      specifiedType: const FullType(bool),
    );
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'signed_at';
    yield object.signedAt == null
        ? null
        : serializers.serialize(
            object.signedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'signed_by';
    yield object.signedBy == null
        ? null
        : serializers.serialize(
            object.signedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'superseded_at';
    yield object.supersededAt == null
        ? null
        : serializers.serialize(
            object.supersededAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationPolicyResponseDto object, {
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
    required AcademicPublicationPolicyResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'moderation_required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.moderationRequired = valueDes;
          break;
        case r'appeal_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.appealEnabled = valueDes;
          break;
        case r'appeal_window_days':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.appealWindowDays = valueDes;
          break;
        case r'appeal_evidence_minimum':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.appealEvidenceMinimum = valueDes;
          break;
        case r'bulk_attendance_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.bulkAttendanceEnabled = valueDes;
          break;
        case r'bulk_grade_draft_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.bulkGradeDraftEnabled = valueDes;
          break;
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'signed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.signedAt = valueDes;
          break;
        case r'signed_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.signedBy = valueDes;
          break;
        case r'superseded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.supersededAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationPolicyResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationPolicyResponseDtoBuilder();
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
