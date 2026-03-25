//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_university_application_dto.g.dart';

/// UpdateUniversityApplicationDto
///
/// Properties:
/// * [status] - Application status
/// * [notes] - Additional notes
/// * [decisionDate] - Decision date in ISO 8601 format
@BuiltValue()
abstract class UpdateUniversityApplicationDto implements Built<UpdateUniversityApplicationDto, UpdateUniversityApplicationDtoBuilder> {
  /// Application status
  @BuiltValueField(wireName: r'status')
  String? get status;

  /// Additional notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  /// Decision date in ISO 8601 format
  @BuiltValueField(wireName: r'decision_date')
  String? get decisionDate;

  UpdateUniversityApplicationDto._();

  factory UpdateUniversityApplicationDto([void updates(UpdateUniversityApplicationDtoBuilder b)]) = _$UpdateUniversityApplicationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateUniversityApplicationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateUniversityApplicationDto> get serializer => _$UpdateUniversityApplicationDtoSerializer();
}

class _$UpdateUniversityApplicationDtoSerializer implements PrimitiveSerializer<UpdateUniversityApplicationDto> {
  @override
  final Iterable<Type> types = const [UpdateUniversityApplicationDto, _$UpdateUniversityApplicationDto];

  @override
  final String wireName = r'UpdateUniversityApplicationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateUniversityApplicationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(String),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
    if (object.decisionDate != null) {
      yield r'decision_date';
      yield serializers.serialize(
        object.decisionDate,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateUniversityApplicationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required UpdateUniversityApplicationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.status = valueDes;
          break;
        case r'notes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.notes = valueDes;
          break;
        case r'decision_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.decisionDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateUniversityApplicationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateUniversityApplicationDtoBuilder();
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

