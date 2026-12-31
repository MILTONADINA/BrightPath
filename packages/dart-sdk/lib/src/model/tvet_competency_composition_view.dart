//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_composition_view.g.dart';

/// TvetCompetencyCompositionView
///
/// Properties:
/// * [kind]
/// * [components]
/// * [n]
@BuiltValue()
abstract class TvetCompetencyCompositionView
    implements
        Built<TvetCompetencyCompositionView,
            TvetCompetencyCompositionViewBuilder> {
  @BuiltValueField(wireName: r'kind')
  TvetCompetencyCompositionViewKindEnum get kind;
  // enum kindEnum {  all,  any,  at_least,  };

  @BuiltValueField(wireName: r'components')
  BuiltList<String> get components;

  @BuiltValueField(wireName: r'n')
  int? get n;

  TvetCompetencyCompositionView._();

  factory TvetCompetencyCompositionView(
          [void updates(TvetCompetencyCompositionViewBuilder b)]) =
      _$TvetCompetencyCompositionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyCompositionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyCompositionView> get serializer =>
      _$TvetCompetencyCompositionViewSerializer();
}

class _$TvetCompetencyCompositionViewSerializer
    implements PrimitiveSerializer<TvetCompetencyCompositionView> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyCompositionView,
    _$TvetCompetencyCompositionView
  ];

  @override
  final String wireName = r'TvetCompetencyCompositionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyCompositionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(TvetCompetencyCompositionViewKindEnum),
    );
    yield r'components';
    yield serializers.serialize(
      object.components,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    if (object.n != null) {
      yield r'n';
      yield serializers.serialize(
        object.n,
        specifiedType: const FullType(int),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetCompetencyCompositionView object, {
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
    required TvetCompetencyCompositionViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(TvetCompetencyCompositionViewKindEnum),
          ) as TvetCompetencyCompositionViewKindEnum;
          result.kind = valueDes;
          break;
        case r'components':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.components.replace(valueDes);
          break;
        case r'n':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.n = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetCompetencyCompositionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyCompositionViewBuilder();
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

class TvetCompetencyCompositionViewKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'all')
  static const TvetCompetencyCompositionViewKindEnum all =
      _$tvetCompetencyCompositionViewKindEnum_all;
  @BuiltValueEnumConst(wireName: r'any')
  static const TvetCompetencyCompositionViewKindEnum any =
      _$tvetCompetencyCompositionViewKindEnum_any;
  @BuiltValueEnumConst(wireName: r'at_least')
  static const TvetCompetencyCompositionViewKindEnum atLeast =
      _$tvetCompetencyCompositionViewKindEnum_atLeast;

  static Serializer<TvetCompetencyCompositionViewKindEnum> get serializer =>
      _$tvetCompetencyCompositionViewKindEnumSerializer;

  const TvetCompetencyCompositionViewKindEnum._(String name) : super(name);

  static BuiltSet<TvetCompetencyCompositionViewKindEnum> get values =>
      _$tvetCompetencyCompositionViewKindEnumValues;
  static TvetCompetencyCompositionViewKindEnum valueOf(String name) =>
      _$tvetCompetencyCompositionViewKindEnumValueOf(name);
}
