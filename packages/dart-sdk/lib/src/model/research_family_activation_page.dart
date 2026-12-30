//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/governance_page_meta.dart';
import 'package:brightpath_api/src/model/research_family_activation_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'research_family_activation_page.g.dart';

/// ResearchFamilyActivationPage
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class ResearchFamilyActivationPage
    implements
        Built<ResearchFamilyActivationPage,
            ResearchFamilyActivationPageBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<ResearchFamilyActivationView> get data;

  @BuiltValueField(wireName: r'meta')
  GovernancePageMeta get meta;

  ResearchFamilyActivationPage._();

  factory ResearchFamilyActivationPage(
          [void updates(ResearchFamilyActivationPageBuilder b)]) =
      _$ResearchFamilyActivationPage;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResearchFamilyActivationPageBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResearchFamilyActivationPage> get serializer =>
      _$ResearchFamilyActivationPageSerializer();
}

class _$ResearchFamilyActivationPageSerializer
    implements PrimitiveSerializer<ResearchFamilyActivationPage> {
  @override
  final Iterable<Type> types = const [
    ResearchFamilyActivationPage,
    _$ResearchFamilyActivationPage
  ];

  @override
  final String wireName = r'ResearchFamilyActivationPage';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResearchFamilyActivationPage object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(ResearchFamilyActivationView)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(GovernancePageMeta),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ResearchFamilyActivationPage object, {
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
    required ResearchFamilyActivationPageBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(ResearchFamilyActivationView)]),
          ) as BuiltList<ResearchFamilyActivationView>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(GovernancePageMeta),
          ) as GovernancePageMeta;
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
  ResearchFamilyActivationPage deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResearchFamilyActivationPageBuilder();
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
