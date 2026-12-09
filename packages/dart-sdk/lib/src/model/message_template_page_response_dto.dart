//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_page_meta_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'message_template_page_response_dto.g.dart';

/// MessageTemplatePageResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class MessageTemplatePageResponseDto
    implements
        Built<
          MessageTemplatePageResponseDto,
          MessageTemplatePageResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<BuiltMap<String, JsonObject?>> get data;

  @BuiltValueField(wireName: r'meta')
  FinancePageMetaDto get meta;

  MessageTemplatePageResponseDto._();

  factory MessageTemplatePageResponseDto([
    void updates(MessageTemplatePageResponseDtoBuilder b),
  ]) = _$MessageTemplatePageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MessageTemplatePageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MessageTemplatePageResponseDto> get serializer =>
      _$MessageTemplatePageResponseDtoSerializer();
}

class _$MessageTemplatePageResponseDtoSerializer
    implements PrimitiveSerializer<MessageTemplatePageResponseDto> {
  @override
  final Iterable<Type> types = const [
    MessageTemplatePageResponseDto,
    _$MessageTemplatePageResponseDto,
  ];

  @override
  final String wireName = r'MessageTemplatePageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MessageTemplatePageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(FinancePageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    MessageTemplatePageResponseDto object, {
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
    required MessageTemplatePageResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(BuiltMap, [
                        FullType(String),
                        FullType.nullable(JsonObject),
                      ]),
                    ]),
                  )
                  as BuiltList<BuiltMap<String, JsonObject?>>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(FinancePageMetaDto),
                  )
                  as FinancePageMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MessageTemplatePageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MessageTemplatePageResponseDtoBuilder();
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
