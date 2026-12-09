//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_save_grade_draft_dto.g.dart';

/// AcademicPublicationSaveGradeDraftDto
///
/// Properties:
/// * [intentId] - Stable client intent id
/// * [baseVersion] - Version the client edited; omitted/null only for the first draft. A stale base is a conflict.
/// * [value] - Decimal score as a string, or null for \"not entered\". A blank is never zero.
/// * [draftedMaxValue] - Maximum score the client drafted against; a changed scale is a conflict, never rounded.
@BuiltValue()
abstract class AcademicPublicationSaveGradeDraftDto
    implements
        Built<
          AcademicPublicationSaveGradeDraftDto,
          AcademicPublicationSaveGradeDraftDtoBuilder
        > {
  /// Stable client intent id
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Version the client edited; omitted/null only for the first draft. A stale base is a conflict.
  @BuiltValueField(wireName: r'base_version')
  JsonObject? get baseVersion;

  /// Decimal score as a string, or null for \"not entered\". A blank is never zero.
  @BuiltValueField(wireName: r'value')
  String? get value;

  /// Maximum score the client drafted against; a changed scale is a conflict, never rounded.
  @BuiltValueField(wireName: r'drafted_max_value')
  String get draftedMaxValue;

  AcademicPublicationSaveGradeDraftDto._();

  factory AcademicPublicationSaveGradeDraftDto([
    void updates(AcademicPublicationSaveGradeDraftDtoBuilder b),
  ]) = _$AcademicPublicationSaveGradeDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationSaveGradeDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationSaveGradeDraftDto> get serializer =>
      _$AcademicPublicationSaveGradeDraftDtoSerializer();
}

class _$AcademicPublicationSaveGradeDraftDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationSaveGradeDraftDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationSaveGradeDraftDto,
    _$AcademicPublicationSaveGradeDraftDto,
  ];

  @override
  final String wireName = r'AcademicPublicationSaveGradeDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationSaveGradeDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.baseVersion != null) {
      yield r'base_version';
      yield serializers.serialize(
        object.baseVersion,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    yield r'value';
    yield object.value == null
        ? null
        : serializers.serialize(
            object.value,
            specifiedType: const FullType.nullable(String),
          );
    yield r'drafted_max_value';
    yield serializers.serialize(
      object.draftedMaxValue,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationSaveGradeDraftDto object, {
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
    required AcademicPublicationSaveGradeDraftDtoBuilder result,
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
        case r'base_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.baseVersion = valueDes;
          break;
        case r'value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.value = valueDes;
          break;
        case r'drafted_max_value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.draftedMaxValue = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationSaveGradeDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationSaveGradeDraftDtoBuilder();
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
