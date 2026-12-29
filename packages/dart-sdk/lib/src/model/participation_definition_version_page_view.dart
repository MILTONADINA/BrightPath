//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/participation_definition_version_view.dart';
import 'package:brightpath_api/src/model/participation_definition_page_meta_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'participation_definition_version_page_view.g.dart';

/// ParticipationDefinitionVersionPageView
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class ParticipationDefinitionVersionPageView
    implements
        Built<ParticipationDefinitionVersionPageView,
            ParticipationDefinitionVersionPageViewBuilder> {
  @BuiltValueField(wireName: r'pagination')
  ParticipationDefinitionVersionPageViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<ParticipationDefinitionVersionView> get data;

  @BuiltValueField(wireName: r'meta')
  ParticipationDefinitionPageMetaView get meta;

  ParticipationDefinitionVersionPageView._();

  factory ParticipationDefinitionVersionPageView(
          [void updates(ParticipationDefinitionVersionPageViewBuilder b)]) =
      _$ParticipationDefinitionVersionPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ParticipationDefinitionVersionPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ParticipationDefinitionVersionPageView> get serializer =>
      _$ParticipationDefinitionVersionPageViewSerializer();
}

class _$ParticipationDefinitionVersionPageViewSerializer
    implements PrimitiveSerializer<ParticipationDefinitionVersionPageView> {
  @override
  final Iterable<Type> types = const [
    ParticipationDefinitionVersionPageView,
    _$ParticipationDefinitionVersionPageView
  ];

  @override
  final String wireName = r'ParticipationDefinitionVersionPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ParticipationDefinitionVersionPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(ParticipationDefinitionVersionPageViewPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(
          BuiltList, [FullType(ParticipationDefinitionVersionView)]),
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
    ParticipationDefinitionVersionPageView object, {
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
    required ParticipationDefinitionVersionPageViewBuilder result,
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
                ParticipationDefinitionVersionPageViewPaginationEnum),
          ) as ParticipationDefinitionVersionPageViewPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(ParticipationDefinitionVersionView)]),
          ) as BuiltList<ParticipationDefinitionVersionView>;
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
  ParticipationDefinitionVersionPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ParticipationDefinitionVersionPageViewBuilder();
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

class ParticipationDefinitionVersionPageViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const ParticipationDefinitionVersionPageViewPaginationEnum
      LIVE_KEYSET =
      _$participationDefinitionVersionPageViewPaginationEnum_LIVE_KEYSET;

  static Serializer<ParticipationDefinitionVersionPageViewPaginationEnum>
      get serializer =>
          _$participationDefinitionVersionPageViewPaginationEnumSerializer;

  const ParticipationDefinitionVersionPageViewPaginationEnum._(String name)
      : super(name);

  static BuiltSet<ParticipationDefinitionVersionPageViewPaginationEnum>
      get values =>
          _$participationDefinitionVersionPageViewPaginationEnumValues;
  static ParticipationDefinitionVersionPageViewPaginationEnum valueOf(
          String name) =>
      _$participationDefinitionVersionPageViewPaginationEnumValueOf(name);
}
