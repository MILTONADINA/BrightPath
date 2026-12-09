//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'rendered_template_dto.g.dart';

/// RenderedTemplateDto
///
/// Properties:
/// * [status]
/// * [languageCode]
/// * [direction]
/// * [body] - Null when no reviewed text exists
/// * [fallback]
@BuiltValue()
abstract class RenderedTemplateDto
    implements Built<RenderedTemplateDto, RenderedTemplateDtoBuilder> {
  @BuiltValueField(wireName: r'status')
  RenderedTemplateDtoStatusEnum get status;
  // enum statusEnum {  reviewed,  fallback,  };

  @BuiltValueField(wireName: r'language_code')
  String get languageCode;

  @BuiltValueField(wireName: r'direction')
  RenderedTemplateDtoDirectionEnum get direction;
  // enum directionEnum {  ltr,  rtl,  };

  /// Null when no reviewed text exists
  @BuiltValueField(wireName: r'body')
  String? get body;

  @BuiltValueField(wireName: r'fallback')
  JsonObject? get fallback;

  RenderedTemplateDto._();

  factory RenderedTemplateDto([void updates(RenderedTemplateDtoBuilder b)]) =
      _$RenderedTemplateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RenderedTemplateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RenderedTemplateDto> get serializer =>
      _$RenderedTemplateDtoSerializer();
}

class _$RenderedTemplateDtoSerializer
    implements PrimitiveSerializer<RenderedTemplateDto> {
  @override
  final Iterable<Type> types = const [
    RenderedTemplateDto,
    _$RenderedTemplateDto,
  ];

  @override
  final String wireName = r'RenderedTemplateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RenderedTemplateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(RenderedTemplateDtoStatusEnum),
    );
    yield r'language_code';
    yield serializers.serialize(
      object.languageCode,
      specifiedType: const FullType(String),
    );
    yield r'direction';
    yield serializers.serialize(
      object.direction,
      specifiedType: const FullType(RenderedTemplateDtoDirectionEnum),
    );
    yield r'body';
    yield object.body == null
        ? null
        : serializers.serialize(
            object.body,
            specifiedType: const FullType.nullable(String),
          );
    yield r'fallback';
    yield object.fallback == null
        ? null
        : serializers.serialize(
            object.fallback,
            specifiedType: const FullType.nullable(JsonObject),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    RenderedTemplateDto object, {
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
    required RenderedTemplateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RenderedTemplateDtoStatusEnum,
                    ),
                  )
                  as RenderedTemplateDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'language_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.languageCode = valueDes;
          break;
        case r'direction':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RenderedTemplateDtoDirectionEnum,
                    ),
                  )
                  as RenderedTemplateDtoDirectionEnum;
          result.direction = valueDes;
          break;
        case r'body':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.body = valueDes;
          break;
        case r'fallback':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.fallback = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RenderedTemplateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RenderedTemplateDtoBuilder();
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

class RenderedTemplateDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'reviewed')
  static const RenderedTemplateDtoStatusEnum reviewed =
      _$renderedTemplateDtoStatusEnum_reviewed;
  @BuiltValueEnumConst(wireName: r'fallback')
  static const RenderedTemplateDtoStatusEnum fallback =
      _$renderedTemplateDtoStatusEnum_fallback;

  static Serializer<RenderedTemplateDtoStatusEnum> get serializer =>
      _$renderedTemplateDtoStatusEnumSerializer;

  const RenderedTemplateDtoStatusEnum._(String name) : super(name);

  static BuiltSet<RenderedTemplateDtoStatusEnum> get values =>
      _$renderedTemplateDtoStatusEnumValues;
  static RenderedTemplateDtoStatusEnum valueOf(String name) =>
      _$renderedTemplateDtoStatusEnumValueOf(name);
}

class RenderedTemplateDtoDirectionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ltr')
  static const RenderedTemplateDtoDirectionEnum ltr =
      _$renderedTemplateDtoDirectionEnum_ltr;
  @BuiltValueEnumConst(wireName: r'rtl')
  static const RenderedTemplateDtoDirectionEnum rtl =
      _$renderedTemplateDtoDirectionEnum_rtl;

  static Serializer<RenderedTemplateDtoDirectionEnum> get serializer =>
      _$renderedTemplateDtoDirectionEnumSerializer;

  const RenderedTemplateDtoDirectionEnum._(String name) : super(name);

  static BuiltSet<RenderedTemplateDtoDirectionEnum> get values =>
      _$renderedTemplateDtoDirectionEnumValues;
  static RenderedTemplateDtoDirectionEnum valueOf(String name) =>
      _$renderedTemplateDtoDirectionEnumValueOf(name);
}
