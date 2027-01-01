//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'course_catalogue_counts_view.g.dart';

/// CourseCatalogueCountsView
///
/// Properties:
/// * [published]
/// * [drafts]
/// * [retired]
@BuiltValue()
abstract class CourseCatalogueCountsView
    implements
        Built<CourseCatalogueCountsView, CourseCatalogueCountsViewBuilder> {
  @BuiltValueField(wireName: r'published')
  num get published;

  @BuiltValueField(wireName: r'drafts')
  num get drafts;

  @BuiltValueField(wireName: r'retired')
  num get retired;

  CourseCatalogueCountsView._();

  factory CourseCatalogueCountsView(
          [void updates(CourseCatalogueCountsViewBuilder b)]) =
      _$CourseCatalogueCountsView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CourseCatalogueCountsViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CourseCatalogueCountsView> get serializer =>
      _$CourseCatalogueCountsViewSerializer();
}

class _$CourseCatalogueCountsViewSerializer
    implements PrimitiveSerializer<CourseCatalogueCountsView> {
  @override
  final Iterable<Type> types = const [
    CourseCatalogueCountsView,
    _$CourseCatalogueCountsView
  ];

  @override
  final String wireName = r'CourseCatalogueCountsView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CourseCatalogueCountsView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'published';
    yield serializers.serialize(
      object.published,
      specifiedType: const FullType(num),
    );
    yield r'drafts';
    yield serializers.serialize(
      object.drafts,
      specifiedType: const FullType(num),
    );
    yield r'retired';
    yield serializers.serialize(
      object.retired,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CourseCatalogueCountsView object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CourseCatalogueCountsViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'published':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.published = valueDes;
          break;
        case r'drafts':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.drafts = valueDes;
          break;
        case r'retired':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.retired = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CourseCatalogueCountsView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CourseCatalogueCountsViewBuilder();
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
