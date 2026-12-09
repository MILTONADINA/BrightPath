//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_material_draft_edit_dto.g.dart';

/// LmsMaterialDraftEditDto
///
/// Properties:
/// * [baseVersion]
/// * [title]
/// * [description]
/// * [descriptionLocale]
/// * [category]
@BuiltValue()
abstract class LmsMaterialDraftEditDto
    implements Built<LmsMaterialDraftEditDto, LmsMaterialDraftEditDtoBuilder> {
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'title')
  String? get title;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'description_locale')
  String? get descriptionLocale;

  @BuiltValueField(wireName: r'category')
  String? get category;

  LmsMaterialDraftEditDto._();

  factory LmsMaterialDraftEditDto([
    void updates(LmsMaterialDraftEditDtoBuilder b),
  ]) = _$LmsMaterialDraftEditDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsMaterialDraftEditDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsMaterialDraftEditDto> get serializer =>
      _$LmsMaterialDraftEditDtoSerializer();
}

class _$LmsMaterialDraftEditDtoSerializer
    implements PrimitiveSerializer<LmsMaterialDraftEditDto> {
  @override
  final Iterable<Type> types = const [
    LmsMaterialDraftEditDto,
    _$LmsMaterialDraftEditDto,
  ];

  @override
  final String wireName = r'LmsMaterialDraftEditDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsMaterialDraftEditDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    if (object.title != null) {
      yield r'title';
      yield serializers.serialize(
        object.title,
        specifiedType: const FullType(String),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.descriptionLocale != null) {
      yield r'description_locale';
      yield serializers.serialize(
        object.descriptionLocale,
        specifiedType: const FullType(String),
      );
    }
    if (object.category != null) {
      yield r'category';
      yield serializers.serialize(
        object.category,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsMaterialDraftEditDto object, {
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
    required LmsMaterialDraftEditDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'description_locale':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.descriptionLocale = valueDes;
          break;
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.category = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsMaterialDraftEditDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsMaterialDraftEditDtoBuilder();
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
