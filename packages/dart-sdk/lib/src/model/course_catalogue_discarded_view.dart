//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'course_catalogue_discarded_view.g.dart';

/// CourseCatalogueDiscardedView
///
/// Properties:
/// * [id]
/// * [state]
@BuiltValue()
abstract class CourseCatalogueDiscardedView
    implements
        Built<CourseCatalogueDiscardedView,
            CourseCatalogueDiscardedViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'state')
  CourseCatalogueDiscardedViewStateEnum get state;
  // enum stateEnum {  discarded,  };

  CourseCatalogueDiscardedView._();

  factory CourseCatalogueDiscardedView(
          [void updates(CourseCatalogueDiscardedViewBuilder b)]) =
      _$CourseCatalogueDiscardedView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CourseCatalogueDiscardedViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CourseCatalogueDiscardedView> get serializer =>
      _$CourseCatalogueDiscardedViewSerializer();
}

class _$CourseCatalogueDiscardedViewSerializer
    implements PrimitiveSerializer<CourseCatalogueDiscardedView> {
  @override
  final Iterable<Type> types = const [
    CourseCatalogueDiscardedView,
    _$CourseCatalogueDiscardedView
  ];

  @override
  final String wireName = r'CourseCatalogueDiscardedView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CourseCatalogueDiscardedView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(CourseCatalogueDiscardedViewStateEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CourseCatalogueDiscardedView object, {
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
    required CourseCatalogueDiscardedViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(CourseCatalogueDiscardedViewStateEnum),
          ) as CourseCatalogueDiscardedViewStateEnum;
          result.state = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CourseCatalogueDiscardedView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CourseCatalogueDiscardedViewBuilder();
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

class CourseCatalogueDiscardedViewStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'discarded')
  static const CourseCatalogueDiscardedViewStateEnum discarded =
      _$courseCatalogueDiscardedViewStateEnum_discarded;

  static Serializer<CourseCatalogueDiscardedViewStateEnum> get serializer =>
      _$courseCatalogueDiscardedViewStateEnumSerializer;

  const CourseCatalogueDiscardedViewStateEnum._(String name) : super(name);

  static BuiltSet<CourseCatalogueDiscardedViewStateEnum> get values =>
      _$courseCatalogueDiscardedViewStateEnumValues;
  static CourseCatalogueDiscardedViewStateEnum valueOf(String name) =>
      _$courseCatalogueDiscardedViewStateEnumValueOf(name);
}
