//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_logbook_entry_dto.g.dart';

/// UpdateLogbookEntryDto
///
/// Properties:
/// * [entryDate]
/// * [activitiesDescription]
/// * [skillsLearned]
/// * [weekNumber]
/// * [supervisorComments]
/// * [supervisorSignatureUrl]
@BuiltValue()
abstract class UpdateLogbookEntryDto
    implements Built<UpdateLogbookEntryDto, UpdateLogbookEntryDtoBuilder> {
  @BuiltValueField(wireName: r'entry_date')
  String? get entryDate;

  @BuiltValueField(wireName: r'activities_description')
  String? get activitiesDescription;

  @BuiltValueField(wireName: r'skills_learned')
  String? get skillsLearned;

  @BuiltValueField(wireName: r'week_number')
  num? get weekNumber;

  @BuiltValueField(wireName: r'supervisor_comments')
  String? get supervisorComments;

  @BuiltValueField(wireName: r'supervisor_signature_url')
  String? get supervisorSignatureUrl;

  UpdateLogbookEntryDto._();

  factory UpdateLogbookEntryDto([
    void updates(UpdateLogbookEntryDtoBuilder b),
  ]) = _$UpdateLogbookEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateLogbookEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateLogbookEntryDto> get serializer =>
      _$UpdateLogbookEntryDtoSerializer();
}

class _$UpdateLogbookEntryDtoSerializer
    implements PrimitiveSerializer<UpdateLogbookEntryDto> {
  @override
  final Iterable<Type> types = const [
    UpdateLogbookEntryDto,
    _$UpdateLogbookEntryDto,
  ];

  @override
  final String wireName = r'UpdateLogbookEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateLogbookEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.entryDate != null) {
      yield r'entry_date';
      yield serializers.serialize(
        object.entryDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.activitiesDescription != null) {
      yield r'activities_description';
      yield serializers.serialize(
        object.activitiesDescription,
        specifiedType: const FullType(String),
      );
    }
    if (object.skillsLearned != null) {
      yield r'skills_learned';
      yield serializers.serialize(
        object.skillsLearned,
        specifiedType: const FullType(String),
      );
    }
    if (object.weekNumber != null) {
      yield r'week_number';
      yield serializers.serialize(
        object.weekNumber,
        specifiedType: const FullType(num),
      );
    }
    if (object.supervisorComments != null) {
      yield r'supervisor_comments';
      yield serializers.serialize(
        object.supervisorComments,
        specifiedType: const FullType(String),
      );
    }
    if (object.supervisorSignatureUrl != null) {
      yield r'supervisor_signature_url';
      yield serializers.serialize(
        object.supervisorSignatureUrl,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateLogbookEntryDto object, {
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
    required UpdateLogbookEntryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'entry_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.entryDate = valueDes;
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.skillsLearned = valueDes;
          break;
        case r'week_number':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.weekNumber = valueDes;
          break;
        case r'supervisor_comments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.supervisorComments = valueDes;
          break;
        case r'supervisor_signature_url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.supervisorSignatureUrl = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateLogbookEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateLogbookEntryDtoBuilder();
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
