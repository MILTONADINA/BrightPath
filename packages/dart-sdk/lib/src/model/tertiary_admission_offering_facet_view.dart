//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_admission_offering_facet_view.g.dart';

/// TertiaryAdmissionOfferingFacetView
///
/// Properties:
/// * [id]
/// * [programmeRef]
/// * [title]
@BuiltValue()
abstract class TertiaryAdmissionOfferingFacetView
    implements
        Built<
          TertiaryAdmissionOfferingFacetView,
          TertiaryAdmissionOfferingFacetViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'programme_ref')
  String get programmeRef;

  @BuiltValueField(wireName: r'title')
  String get title;

  TertiaryAdmissionOfferingFacetView._();

  factory TertiaryAdmissionOfferingFacetView([
    void updates(TertiaryAdmissionOfferingFacetViewBuilder b),
  ]) = _$TertiaryAdmissionOfferingFacetView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAdmissionOfferingFacetViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAdmissionOfferingFacetView> get serializer =>
      _$TertiaryAdmissionOfferingFacetViewSerializer();
}

class _$TertiaryAdmissionOfferingFacetViewSerializer
    implements PrimitiveSerializer<TertiaryAdmissionOfferingFacetView> {
  @override
  final Iterable<Type> types = const [
    TertiaryAdmissionOfferingFacetView,
    _$TertiaryAdmissionOfferingFacetView,
  ];

  @override
  final String wireName = r'TertiaryAdmissionOfferingFacetView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAdmissionOfferingFacetView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'programme_ref';
    yield serializers.serialize(
      object.programmeRef,
      specifiedType: const FullType(String),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAdmissionOfferingFacetView object, {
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
    required TertiaryAdmissionOfferingFacetViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'programme_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.programmeRef = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAdmissionOfferingFacetView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAdmissionOfferingFacetViewBuilder();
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
