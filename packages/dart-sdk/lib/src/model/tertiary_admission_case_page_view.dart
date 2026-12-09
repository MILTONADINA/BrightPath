//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/tertiary_admission_case_item_view.dart';
import 'package:brightpath_api/src/model/tertiary_admission_offering_facet_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_admission_case_page_view.g.dart';

/// TertiaryAdmissionCasePageView
///
/// Properties:
/// * [data]
/// * [nextCursor] - Pass as `after` for the next page
/// * [offerings] - Programme offerings of the school for the filter (at most 100)
@BuiltValue()
abstract class TertiaryAdmissionCasePageView
    implements
        Built<
          TertiaryAdmissionCasePageView,
          TertiaryAdmissionCasePageViewBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<TertiaryAdmissionCaseItemView> get data;

  /// Pass as `after` for the next page
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  /// Programme offerings of the school for the filter (at most 100)
  @BuiltValueField(wireName: r'offerings')
  BuiltList<TertiaryAdmissionOfferingFacetView> get offerings;

  TertiaryAdmissionCasePageView._();

  factory TertiaryAdmissionCasePageView([
    void updates(TertiaryAdmissionCasePageViewBuilder b),
  ]) = _$TertiaryAdmissionCasePageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAdmissionCasePageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAdmissionCasePageView> get serializer =>
      _$TertiaryAdmissionCasePageViewSerializer();
}

class _$TertiaryAdmissionCasePageViewSerializer
    implements PrimitiveSerializer<TertiaryAdmissionCasePageView> {
  @override
  final Iterable<Type> types = const [
    TertiaryAdmissionCasePageView,
    _$TertiaryAdmissionCasePageView,
  ];

  @override
  final String wireName = r'TertiaryAdmissionCasePageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAdmissionCasePageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryAdmissionCaseItemView),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'offerings';
    yield serializers.serialize(
      object.offerings,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryAdmissionOfferingFacetView),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAdmissionCasePageView object, {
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
    required TertiaryAdmissionCasePageViewBuilder result,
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
                      FullType(TertiaryAdmissionCaseItemView),
                    ]),
                  )
                  as BuiltList<TertiaryAdmissionCaseItemView>;
          result.data.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'offerings':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryAdmissionOfferingFacetView),
                    ]),
                  )
                  as BuiltList<TertiaryAdmissionOfferingFacetView>;
          result.offerings.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAdmissionCasePageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAdmissionCasePageViewBuilder();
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
