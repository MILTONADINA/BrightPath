//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/setup_template_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'setup_default_templates_dto.g.dart';

/// SetupDefaultTemplatesDto
///
/// Properties:
/// * [templates]
@BuiltValue()
abstract class SetupDefaultTemplatesDto
    implements
        Built<SetupDefaultTemplatesDto, SetupDefaultTemplatesDtoBuilder> {
  @BuiltValueField(wireName: r'templates')
  BuiltList<SetupTemplateDto> get templates;

  SetupDefaultTemplatesDto._();

  factory SetupDefaultTemplatesDto([
    void updates(SetupDefaultTemplatesDtoBuilder b),
  ]) = _$SetupDefaultTemplatesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SetupDefaultTemplatesDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SetupDefaultTemplatesDto> get serializer =>
      _$SetupDefaultTemplatesDtoSerializer();
}

class _$SetupDefaultTemplatesDtoSerializer
    implements PrimitiveSerializer<SetupDefaultTemplatesDto> {
  @override
  final Iterable<Type> types = const [
    SetupDefaultTemplatesDto,
    _$SetupDefaultTemplatesDto,
  ];

  @override
  final String wireName = r'SetupDefaultTemplatesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SetupDefaultTemplatesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'templates';
    yield serializers.serialize(
      object.templates,
      specifiedType: const FullType(BuiltList, [FullType(SetupTemplateDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SetupDefaultTemplatesDto object, {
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
    required SetupDefaultTemplatesDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'templates':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(SetupTemplateDto),
                    ]),
                  )
                  as BuiltList<SetupTemplateDto>;
          result.templates.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SetupDefaultTemplatesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SetupDefaultTemplatesDtoBuilder();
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
