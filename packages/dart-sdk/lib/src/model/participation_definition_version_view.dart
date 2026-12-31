//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'participation_definition_version_view.g.dart';

/// ParticipationDefinitionVersionView
///
/// Properties:
/// * [code]
/// * [inputs]
/// * [windowDays]
/// * [formulaRef]
/// * [permittedUse]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [definitionId]
/// * [version]
/// * [approvedBy]
@BuiltValue()
abstract class ParticipationDefinitionVersionView
    implements
        Built<ParticipationDefinitionVersionView,
            ParticipationDefinitionVersionViewBuilder> {
  @BuiltValueField(wireName: r'code')
  String get code;

  @BuiltValueField(wireName: r'inputs')
  BuiltList<String> get inputs;

  @BuiltValueField(wireName: r'windowDays')
  num get windowDays;

  @BuiltValueField(wireName: r'formulaRef')
  String get formulaRef;

  @BuiltValueField(wireName: r'permittedUse')
  String get permittedUse;

  @BuiltValueField(wireName: r'effectiveFrom')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effectiveTo')
  DateTime? get effectiveTo;

  @BuiltValueField(wireName: r'definitionId')
  String get definitionId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'approvedBy')
  String? get approvedBy;

  ParticipationDefinitionVersionView._();

  factory ParticipationDefinitionVersionView(
          [void updates(ParticipationDefinitionVersionViewBuilder b)]) =
      _$ParticipationDefinitionVersionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ParticipationDefinitionVersionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ParticipationDefinitionVersionView> get serializer =>
      _$ParticipationDefinitionVersionViewSerializer();
}

class _$ParticipationDefinitionVersionViewSerializer
    implements PrimitiveSerializer<ParticipationDefinitionVersionView> {
  @override
  final Iterable<Type> types = const [
    ParticipationDefinitionVersionView,
    _$ParticipationDefinitionVersionView
  ];

  @override
  final String wireName = r'ParticipationDefinitionVersionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ParticipationDefinitionVersionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'inputs';
    yield serializers.serialize(
      object.inputs,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'windowDays';
    yield serializers.serialize(
      object.windowDays,
      specifiedType: const FullType(num),
    );
    yield r'formulaRef';
    yield serializers.serialize(
      object.formulaRef,
      specifiedType: const FullType(String),
    );
    yield r'permittedUse';
    yield serializers.serialize(
      object.permittedUse,
      specifiedType: const FullType(String),
    );
    yield r'effectiveFrom';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effectiveTo';
    yield object.effectiveTo == null
        ? null
        : serializers.serialize(
            object.effectiveTo,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'definitionId';
    yield serializers.serialize(
      object.definitionId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'approvedBy';
    yield object.approvedBy == null
        ? null
        : serializers.serialize(
            object.approvedBy,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ParticipationDefinitionVersionView object, {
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
    required ParticipationDefinitionVersionViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.code = valueDes;
          break;
        case r'inputs':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.inputs.replace(valueDes);
          break;
        case r'windowDays':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.windowDays = valueDes;
          break;
        case r'formulaRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.formulaRef = valueDes;
          break;
        case r'permittedUse':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.permittedUse = valueDes;
          break;
        case r'effectiveFrom':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effectiveTo':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'definitionId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.definitionId = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'approvedBy':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.approvedBy = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ParticipationDefinitionVersionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ParticipationDefinitionVersionViewBuilder();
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
