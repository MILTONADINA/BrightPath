//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_logbook_corrected_entry_response_dto.g.dart';

/// TvetLogbookCorrectedEntryResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [createdAt]
/// * [updatedAt]
/// * [attachmentId]
/// * [entryDate]
/// * [entryVersion]
/// * [weekNumber]
/// * [hoursWorked]
/// * [activitiesDescription]
/// * [skillsLearned]
/// * [supervisorSignatureUrl]
/// * [supervisorComments]
/// * [uploadedAt]
/// * [supersedesId]
/// * [correctionIntentId]
@BuiltValue()
abstract class TvetLogbookCorrectedEntryResponseDto
    implements
        Built<
          TvetLogbookCorrectedEntryResponseDto,
          TvetLogbookCorrectedEntryResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  @BuiltValueField(wireName: r'attachment_id')
  String get attachmentId;

  @BuiltValueField(wireName: r'entry_date')
  DateTime get entryDate;

  @BuiltValueField(wireName: r'entry_version')
  num get entryVersion;

  @BuiltValueField(wireName: r'week_number')
  num? get weekNumber;

  @BuiltValueField(wireName: r'hours_worked')
  num? get hoursWorked;

  @BuiltValueField(wireName: r'activities_description')
  String get activitiesDescription;

  @BuiltValueField(wireName: r'skills_learned')
  String? get skillsLearned;

  @BuiltValueField(wireName: r'supervisor_signature_url')
  String? get supervisorSignatureUrl;

  @BuiltValueField(wireName: r'supervisor_comments')
  String? get supervisorComments;

  @BuiltValueField(wireName: r'uploaded_at')
  DateTime? get uploadedAt;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  @BuiltValueField(wireName: r'correction_intent_id')
  String? get correctionIntentId;

  TvetLogbookCorrectedEntryResponseDto._();

  factory TvetLogbookCorrectedEntryResponseDto([
    void updates(TvetLogbookCorrectedEntryResponseDtoBuilder b),
  ]) = _$TvetLogbookCorrectedEntryResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetLogbookCorrectedEntryResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetLogbookCorrectedEntryResponseDto> get serializer =>
      _$TvetLogbookCorrectedEntryResponseDtoSerializer();
}

class _$TvetLogbookCorrectedEntryResponseDtoSerializer
    implements PrimitiveSerializer<TvetLogbookCorrectedEntryResponseDto> {
  @override
  final Iterable<Type> types = const [
    TvetLogbookCorrectedEntryResponseDto,
    _$TvetLogbookCorrectedEntryResponseDto,
  ];

  @override
  final String wireName = r'TvetLogbookCorrectedEntryResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetLogbookCorrectedEntryResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'attachment_id';
    yield serializers.serialize(
      object.attachmentId,
      specifiedType: const FullType(String),
    );
    yield r'entry_date';
    yield serializers.serialize(
      object.entryDate,
      specifiedType: const FullType(DateTime),
    );
    yield r'entry_version';
    yield serializers.serialize(
      object.entryVersion,
      specifiedType: const FullType(num),
    );
    yield r'week_number';
    yield object.weekNumber == null
        ? null
        : serializers.serialize(
            object.weekNumber,
            specifiedType: const FullType.nullable(num),
          );
    yield r'hours_worked';
    yield object.hoursWorked == null
        ? null
        : serializers.serialize(
            object.hoursWorked,
            specifiedType: const FullType.nullable(num),
          );
    yield r'activities_description';
    yield serializers.serialize(
      object.activitiesDescription,
      specifiedType: const FullType(String),
    );
    yield r'skills_learned';
    yield object.skillsLearned == null
        ? null
        : serializers.serialize(
            object.skillsLearned,
            specifiedType: const FullType.nullable(String),
          );
    yield r'supervisor_signature_url';
    yield object.supervisorSignatureUrl == null
        ? null
        : serializers.serialize(
            object.supervisorSignatureUrl,
            specifiedType: const FullType.nullable(String),
          );
    yield r'supervisor_comments';
    yield object.supervisorComments == null
        ? null
        : serializers.serialize(
            object.supervisorComments,
            specifiedType: const FullType.nullable(String),
          );
    yield r'uploaded_at';
    yield object.uploadedAt == null
        ? null
        : serializers.serialize(
            object.uploadedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'supersedes_id';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'correction_intent_id';
    yield object.correctionIntentId == null
        ? null
        : serializers.serialize(
            object.correctionIntentId,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetLogbookCorrectedEntryResponseDto object, {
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
    required TvetLogbookCorrectedEntryResponseDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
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
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        case r'attachment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.attachmentId = valueDes;
          break;
        case r'entry_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.entryDate = valueDes;
          break;
        case r'entry_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.entryVersion = valueDes;
          break;
        case r'week_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.weekNumber = valueDes;
          break;
        case r'hours_worked':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.hoursWorked = valueDes;
          break;
        case r'activities_description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.activitiesDescription = valueDes;
          break;
        case r'skills_learned':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.skillsLearned = valueDes;
          break;
        case r'supervisor_signature_url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supervisorSignatureUrl = valueDes;
          break;
        case r'supervisor_comments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supervisorComments = valueDes;
          break;
        case r'uploaded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.uploadedAt = valueDes;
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
        case r'correction_intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.correctionIntentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetLogbookCorrectedEntryResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetLogbookCorrectedEntryResponseDtoBuilder();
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
