//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/participation_definition_draft_view.dart';
import 'package:brightpath_api/src/model/participation_definition_page_meta_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'participation_definition_draft_page_view.g.dart';

/// ParticipationDefinitionDraftPageView
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class ParticipationDefinitionDraftPageView
    implements
        Built<ParticipationDefinitionDraftPageView,
            ParticipationDefinitionDraftPageViewBuilder> {
  @BuiltValueField(wireName: r'pagination')
  ParticipationDefinitionDraftPageViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<ParticipationDefinitionDraftView> get data;

  @BuiltValueField(wireName: r'meta')
  ParticipationDefinitionPageMetaView get meta;

  ParticipationDefinitionDraftPageView._();

  factory ParticipationDefinitionDraftPageView(
          [void updates(ParticipationDefinitionDraftPageViewBuilder b)]) =
      _$ParticipationDefinitionDraftPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ParticipationDefinitionDraftPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ParticipationDefinitionDraftPageView> get serializer =>
      _$ParticipationDefinitionDraftPageViewSerializer();
}

class _$ParticipationDefinitionDraftPageViewSerializer
    implements PrimitiveSerializer<ParticipationDefinitionDraftPageView> {
  @override
  final Iterable<Type> types = const [
    ParticipationDefinitionDraftPageView,
    _$ParticipationDefinitionDraftPageView
  ];

  @override
  final String wireName = r'ParticipationDefinitionDraftPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ParticipationDefinitionDraftPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(ParticipationDefinitionDraftPageViewPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(
          BuiltList, [FullType(ParticipationDefinitionDraftView)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(ParticipationDefinitionPageMetaView),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ParticipationDefinitionDraftPageView object, {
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
    required ParticipationDefinitionDraftPageViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                ParticipationDefinitionDraftPageViewPaginationEnum),
          ) as ParticipationDefinitionDraftPageViewPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(ParticipationDefinitionDraftView)]),
          ) as BuiltList<ParticipationDefinitionDraftView>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ParticipationDefinitionPageMetaView),
          ) as ParticipationDefinitionPageMetaView;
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
  ParticipationDefinitionDraftPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ParticipationDefinitionDraftPageViewBuilder();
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

class ParticipationDefinitionDraftPageViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const ParticipationDefinitionDraftPageViewPaginationEnum LIVE_KEYSET =
      _$participationDefinitionDraftPageViewPaginationEnum_LIVE_KEYSET;

  static Serializer<ParticipationDefinitionDraftPageViewPaginationEnum>
      get serializer =>
          _$participationDefinitionDraftPageViewPaginationEnumSerializer;

  const ParticipationDefinitionDraftPageViewPaginationEnum._(String name)
      : super(name);

  static BuiltSet<ParticipationDefinitionDraftPageViewPaginationEnum>
      get values => _$participationDefinitionDraftPageViewPaginationEnumValues;
  static ParticipationDefinitionDraftPageViewPaginationEnum valueOf(
          String name) =>
      _$participationDefinitionDraftPageViewPaginationEnumValueOf(name);
}
