//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'correct_recruitment_application_dto.g.dart';

/// CorrectRecruitmentApplicationDto
///
/// Properties:
/// * [intentId] - Client intent id; a replay returns the same corrected application.
/// * [expectedVersion] - The application version being corrected; a newer version refuses.
/// * [fields] - The complete allowlisted fields of the corrected version.
@BuiltValue()
abstract class CorrectRecruitmentApplicationDto
    implements
        Built<
          CorrectRecruitmentApplicationDto,
          CorrectRecruitmentApplicationDtoBuilder
        > {
  /// Client intent id; a replay returns the same corrected application.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The application version being corrected; a newer version refuses.
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  /// The complete allowlisted fields of the corrected version.
  @BuiltValueField(wireName: r'fields')
  BuiltMap<String, JsonObject?> get fields;

  CorrectRecruitmentApplicationDto._();

  factory CorrectRecruitmentApplicationDto([
    void updates(CorrectRecruitmentApplicationDtoBuilder b),
  ]) = _$CorrectRecruitmentApplicationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CorrectRecruitmentApplicationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CorrectRecruitmentApplicationDto> get serializer =>
      _$CorrectRecruitmentApplicationDtoSerializer();
}

class _$CorrectRecruitmentApplicationDtoSerializer
    implements PrimitiveSerializer<CorrectRecruitmentApplicationDto> {
  @override
  final Iterable<Type> types = const [
    CorrectRecruitmentApplicationDto,
    _$CorrectRecruitmentApplicationDto,
  ];

  @override
  final String wireName = r'CorrectRecruitmentApplicationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CorrectRecruitmentApplicationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'fields';
    yield serializers.serialize(
      object.fields,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CorrectRecruitmentApplicationDto object, {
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
    required CorrectRecruitmentApplicationDtoBuilder result,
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
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.fields.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CorrectRecruitmentApplicationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CorrectRecruitmentApplicationDtoBuilder();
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
