//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'activity_category_dto.g.dart';

/// ActivityCategoryDto
///
/// Properties:
/// * [value]
/// * [label]
@BuiltValue()
abstract class ActivityCategoryDto
    implements Built<ActivityCategoryDto, ActivityCategoryDtoBuilder> {
  @BuiltValueField(wireName: r'value')
  String get value;

  @BuiltValueField(wireName: r'label')
  String get label;

  ActivityCategoryDto._();

  factory ActivityCategoryDto([void updates(ActivityCategoryDtoBuilder b)]) =
      _$ActivityCategoryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ActivityCategoryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ActivityCategoryDto> get serializer =>
      _$ActivityCategoryDtoSerializer();
}

class _$ActivityCategoryDtoSerializer
    implements PrimitiveSerializer<ActivityCategoryDto> {
  @override
  final Iterable<Type> types = const [
    ActivityCategoryDto,
    _$ActivityCategoryDto,
  ];

  @override
  final String wireName = r'ActivityCategoryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActivityCategoryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'value';
    yield serializers.serialize(
      object.value,
      specifiedType: const FullType(String),
    );
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ActivityCategoryDto object, {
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
    required ActivityCategoryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'value':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.value = valueDes;
          break;
        case r'label':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.label = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ActivityCategoryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ActivityCategoryDtoBuilder();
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
