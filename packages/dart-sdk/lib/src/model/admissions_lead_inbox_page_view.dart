//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/admissions_lead_inbox_item_view.dart';
import 'package:brightpath_api/src/model/admissions_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_lead_inbox_page_view.g.dart';

/// AdmissionsLeadInboxPageView
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class AdmissionsLeadInboxPageView
    implements
        Built<AdmissionsLeadInboxPageView, AdmissionsLeadInboxPageViewBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<AdmissionsLeadInboxItemView> get data;

  @BuiltValueField(wireName: r'meta')
  AdmissionsPageMetaDto get meta;

  AdmissionsLeadInboxPageView._();

  factory AdmissionsLeadInboxPageView([
    void updates(AdmissionsLeadInboxPageViewBuilder b),
  ]) = _$AdmissionsLeadInboxPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsLeadInboxPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsLeadInboxPageView> get serializer =>
      _$AdmissionsLeadInboxPageViewSerializer();
}

class _$AdmissionsLeadInboxPageViewSerializer
    implements PrimitiveSerializer<AdmissionsLeadInboxPageView> {
  @override
  final Iterable<Type> types = const [
    AdmissionsLeadInboxPageView,
    _$AdmissionsLeadInboxPageView,
  ];

  @override
  final String wireName = r'AdmissionsLeadInboxPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsLeadInboxPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(AdmissionsLeadInboxItemView),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(AdmissionsPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsLeadInboxPageView object, {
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
    required AdmissionsLeadInboxPageViewBuilder result,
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
                      FullType(AdmissionsLeadInboxItemView),
                    ]),
                  )
                  as BuiltList<AdmissionsLeadInboxItemView>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AdmissionsPageMetaDto),
                  )
                  as AdmissionsPageMetaDto;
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
  AdmissionsLeadInboxPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsLeadInboxPageViewBuilder();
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
