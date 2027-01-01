//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/pair.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'draft_option.g.dart';

/// DraftOption
///
/// Properties:
/// * [intentId] - One per filled form
/// * [organizationId]
/// * [id]
/// * [subjects]
/// * [name]
/// * [yearId]
/// * [gradeId]
/// * [programId]
/// * [minimum]
/// * [maximum]
/// * [exclusions]
/// * [prerequisites]
@BuiltValue()
abstract class DraftOption implements Built<DraftOption, DraftOptionBuilder> {
  /// One per filled form
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organizationId')
  String get organizationId;

  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'subjects')
  BuiltList<String> get subjects;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'yearId')
  String get yearId;

  @BuiltValueField(wireName: r'gradeId')
  String? get gradeId;

  @BuiltValueField(wireName: r'programId')
  String? get programId;

  @BuiltValueField(wireName: r'minimum')
  num get minimum;

  @BuiltValueField(wireName: r'maximum')
  num get maximum;

  @BuiltValueField(wireName: r'exclusions')
  BuiltList<Pair> get exclusions;

  @BuiltValueField(wireName: r'prerequisites')
  BuiltList<Pair> get prerequisites;

  DraftOption._();

  factory DraftOption([void updates(DraftOptionBuilder b)]) = _$DraftOption;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DraftOptionBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DraftOption> get serializer => _$DraftOptionSerializer();
}

class _$DraftOptionSerializer implements PrimitiveSerializer<DraftOption> {
  @override
  final Iterable<Type> types = const [DraftOption, _$DraftOption];

  @override
  final String wireName = r'DraftOption';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DraftOption object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organizationId';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'subjects';
    yield serializers.serialize(
      object.subjects,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'yearId';
    yield serializers.serialize(
      object.yearId,
      specifiedType: const FullType(String),
    );
    if (object.gradeId != null) {
      yield r'gradeId';
      yield serializers.serialize(
        object.gradeId,
        specifiedType: const FullType(String),
      );
    }
    if (object.programId != null) {
      yield r'programId';
      yield serializers.serialize(
        object.programId,
        specifiedType: const FullType(String),
      );
    }
    yield r'minimum';
    yield serializers.serialize(
      object.minimum,
      specifiedType: const FullType(num),
    );
    yield r'maximum';
    yield serializers.serialize(
      object.maximum,
      specifiedType: const FullType(num),
    );
    yield r'exclusions';
    yield serializers.serialize(
      object.exclusions,
      specifiedType: const FullType(BuiltList, [FullType(Pair)]),
    );
    yield r'prerequisites';
    yield serializers.serialize(
      object.prerequisites,
      specifiedType: const FullType(BuiltList, [FullType(Pair)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DraftOption object, {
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
    required DraftOptionBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'organizationId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'subjects':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.subjects.replace(valueDes);
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'yearId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.yearId = valueDes;
          break;
        case r'gradeId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.gradeId = valueDes;
          break;
        case r'programId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.programId = valueDes;
          break;
        case r'minimum':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.minimum = valueDes;
          break;
        case r'maximum':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.maximum = valueDes;
          break;
        case r'exclusions':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(Pair)]),
          ) as BuiltList<Pair>;
          result.exclusions.replace(valueDes);
          break;
        case r'prerequisites':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(Pair)]),
          ) as BuiltList<Pair>;
          result.prerequisites.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DraftOption deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DraftOptionBuilder();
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
