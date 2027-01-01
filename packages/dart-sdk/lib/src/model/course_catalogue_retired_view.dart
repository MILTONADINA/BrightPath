//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'course_catalogue_retired_view.g.dart';

/// CourseCatalogueRetiredView
///
/// Properties:
/// * [id]
/// * [state]
@BuiltValue()
abstract class CourseCatalogueRetiredView
    implements
        Built<CourseCatalogueRetiredView, CourseCatalogueRetiredViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'state')
  CourseCatalogueRetiredViewStateEnum get state;
  // enum stateEnum {  retired,  };

  CourseCatalogueRetiredView._();

  factory CourseCatalogueRetiredView(
          [void updates(CourseCatalogueRetiredViewBuilder b)]) =
      _$CourseCatalogueRetiredView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CourseCatalogueRetiredViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CourseCatalogueRetiredView> get serializer =>
      _$CourseCatalogueRetiredViewSerializer();
}

class _$CourseCatalogueRetiredViewSerializer
    implements PrimitiveSerializer<CourseCatalogueRetiredView> {
  @override
  final Iterable<Type> types = const [
    CourseCatalogueRetiredView,
    _$CourseCatalogueRetiredView
  ];

  @override
  final String wireName = r'CourseCatalogueRetiredView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CourseCatalogueRetiredView object, {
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
      specifiedType: const FullType(CourseCatalogueRetiredViewStateEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CourseCatalogueRetiredView object, {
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
    required CourseCatalogueRetiredViewBuilder result,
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
            specifiedType: const FullType(CourseCatalogueRetiredViewStateEnum),
          ) as CourseCatalogueRetiredViewStateEnum;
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
  CourseCatalogueRetiredView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CourseCatalogueRetiredViewBuilder();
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

class CourseCatalogueRetiredViewStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'retired')
  static const CourseCatalogueRetiredViewStateEnum retired =
      _$courseCatalogueRetiredViewStateEnum_retired;

  static Serializer<CourseCatalogueRetiredViewStateEnum> get serializer =>
      _$courseCatalogueRetiredViewStateEnumSerializer;

  const CourseCatalogueRetiredViewStateEnum._(String name) : super(name);

  static BuiltSet<CourseCatalogueRetiredViewStateEnum> get values =>
      _$courseCatalogueRetiredViewStateEnumValues;
  static CourseCatalogueRetiredViewStateEnum valueOf(String name) =>
      _$courseCatalogueRetiredViewStateEnumValueOf(name);
}
