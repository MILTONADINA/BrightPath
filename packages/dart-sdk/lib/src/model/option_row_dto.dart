//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/option_pair_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'option_row_dto.g.dart';

/// OptionRowDto
///
/// Properties:
/// * [id] - Record id, or the subject code
/// * [name]
/// * [isCore]
/// * [year]
/// * [cohort]
/// * [version]
/// * [confirmed]
/// * [subjects]
/// * [subjectNames]
/// * [minimum]
/// * [maximum]
/// * [exclusions]
/// * [prerequisites]
@BuiltValue()
abstract class OptionRowDto
    implements Built<OptionRowDto, OptionRowDtoBuilder> {
  /// Record id, or the subject code
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String? get name;

  @BuiltValueField(wireName: r'is_core')
  bool? get isCore;

  @BuiltValueField(wireName: r'year')
  String? get year;

  @BuiltValueField(wireName: r'cohort')
  String? get cohort;

  @BuiltValueField(wireName: r'version')
  num? get version;

  @BuiltValueField(wireName: r'confirmed')
  bool? get confirmed;

  @BuiltValueField(wireName: r'subjects')
  BuiltList<String>? get subjects;

  @BuiltValueField(wireName: r'subjectNames')
  BuiltList<String>? get subjectNames;

  @BuiltValueField(wireName: r'minimum')
  num? get minimum;

  @BuiltValueField(wireName: r'maximum')
  num? get maximum;

  @BuiltValueField(wireName: r'exclusions')
  BuiltList<OptionPairDto>? get exclusions;

  @BuiltValueField(wireName: r'prerequisites')
  BuiltList<OptionPairDto>? get prerequisites;

  OptionRowDto._();

  factory OptionRowDto([void updates(OptionRowDtoBuilder b)]) = _$OptionRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OptionRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OptionRowDto> get serializer => _$OptionRowDtoSerializer();
}

class _$OptionRowDtoSerializer implements PrimitiveSerializer<OptionRowDto> {
  @override
  final Iterable<Type> types = const [OptionRowDto, _$OptionRowDto];

  @override
  final String wireName = r'OptionRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OptionRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
    if (object.isCore != null) {
      yield r'is_core';
      yield serializers.serialize(
        object.isCore,
        specifiedType: const FullType(bool),
      );
    }
    if (object.year != null) {
      yield r'year';
      yield serializers.serialize(
        object.year,
        specifiedType: const FullType(String),
      );
    }
    if (object.cohort != null) {
      yield r'cohort';
      yield serializers.serialize(
        object.cohort,
        specifiedType: const FullType(String),
      );
    }
    if (object.version != null) {
      yield r'version';
      yield serializers.serialize(
        object.version,
        specifiedType: const FullType(num),
      );
    }
    if (object.confirmed != null) {
      yield r'confirmed';
      yield serializers.serialize(
        object.confirmed,
        specifiedType: const FullType(bool),
      );
    }
    if (object.subjects != null) {
      yield r'subjects';
      yield serializers.serialize(
        object.subjects,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.subjectNames != null) {
      yield r'subjectNames';
      yield serializers.serialize(
        object.subjectNames,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.minimum != null) {
      yield r'minimum';
      yield serializers.serialize(
        object.minimum,
        specifiedType: const FullType(num),
      );
    }
    if (object.maximum != null) {
      yield r'maximum';
      yield serializers.serialize(
        object.maximum,
        specifiedType: const FullType(num),
      );
    }
    if (object.exclusions != null) {
      yield r'exclusions';
      yield serializers.serialize(
        object.exclusions,
        specifiedType: const FullType(BuiltList, [FullType(OptionPairDto)]),
      );
    }
    if (object.prerequisites != null) {
      yield r'prerequisites';
      yield serializers.serialize(
        object.prerequisites,
        specifiedType: const FullType(BuiltList, [FullType(OptionPairDto)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    OptionRowDto object, {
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
    required OptionRowDtoBuilder result,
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
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'is_core':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.isCore = valueDes;
          break;
        case r'year':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.year = valueDes;
          break;
        case r'cohort':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.cohort = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'confirmed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.confirmed = valueDes;
          break;
        case r'subjects':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.subjects.replace(valueDes);
          break;
        case r'subjectNames':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.subjectNames.replace(valueDes);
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
            specifiedType: const FullType(BuiltList, [FullType(OptionPairDto)]),
          ) as BuiltList<OptionPairDto>;
          result.exclusions.replace(valueDes);
          break;
        case r'prerequisites':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(OptionPairDto)]),
          ) as BuiltList<OptionPairDto>;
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
  OptionRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OptionRowDtoBuilder();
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
