//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/tertiary_engagement_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:brightpath_api/src/model/tertiary_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_engagement_page_dto.g.dart';

/// TertiaryEngagementPageDto
///
/// Properties:
/// * [model] - Model version and purpose the outputs rest on; null when unapproved
/// * [data]
/// * [meta]
/// * [decidesAcademicConsequence] - Fixed statement: an indicator prompts human review and never decides an academic consequence
@BuiltValue()
abstract class TertiaryEngagementPageDto
    implements
        Built<TertiaryEngagementPageDto, TertiaryEngagementPageDtoBuilder> {
  /// Model version and purpose the outputs rest on; null when unapproved
  @BuiltValueField(wireName: r'model')
  JsonObject get model;

  @BuiltValueField(wireName: r'data')
  BuiltList<TertiaryEngagementItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  TertiaryPageMetaDto get meta;

  /// Fixed statement: an indicator prompts human review and never decides an academic consequence
  @BuiltValueField(wireName: r'decides_academic_consequence')
  bool get decidesAcademicConsequence;

  TertiaryEngagementPageDto._();

  factory TertiaryEngagementPageDto([
    void updates(TertiaryEngagementPageDtoBuilder b),
  ]) = _$TertiaryEngagementPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryEngagementPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryEngagementPageDto> get serializer =>
      _$TertiaryEngagementPageDtoSerializer();
}

class _$TertiaryEngagementPageDtoSerializer
    implements PrimitiveSerializer<TertiaryEngagementPageDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryEngagementPageDto,
    _$TertiaryEngagementPageDto,
  ];

  @override
  final String wireName = r'TertiaryEngagementPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryEngagementPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'model';
    yield serializers.serialize(
      object.model,
      specifiedType: const FullType(JsonObject),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryEngagementItemDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(TertiaryPageMetaDto),
    );
    yield r'decides_academic_consequence';
    yield serializers.serialize(
      object.decidesAcademicConsequence,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryEngagementPageDto object, {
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
    required TertiaryEngagementPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'model':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.model = valueDes;
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryEngagementItemDto),
                    ]),
                  )
                  as BuiltList<TertiaryEngagementItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(TertiaryPageMetaDto),
                  )
                  as TertiaryPageMetaDto;
          result.meta.replace(valueDes);
          break;
        case r'decides_academic_consequence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.decidesAcademicConsequence = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryEngagementPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryEngagementPageDtoBuilder();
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
