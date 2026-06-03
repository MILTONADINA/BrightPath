//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_competency_unit_dto.g.dart';

/// CreateCompetencyUnitDto
///
/// Properties:
/// * [name] - Unit name
/// * [code] - Unit code
/// * [description] - Description
/// * [programId] - Program ID
/// * [level] - Level (1-5)
/// * [creditHours] - Credit hours
@BuiltValue()
abstract class CreateCompetencyUnitDto implements Built<CreateCompetencyUnitDto, CreateCompetencyUnitDtoBuilder> {
  /// Unit name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Unit code
  @BuiltValueField(wireName: r'code')
  String? get code;

  /// Description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Program ID
  @BuiltValueField(wireName: r'program_id')
  String? get programId;

  /// Level (1-5)
  @BuiltValueField(wireName: r'level')
  num? get level;

  /// Credit hours
  @BuiltValueField(wireName: r'credit_hours')
  num? get creditHours;

  CreateCompetencyUnitDto._();

  factory CreateCompetencyUnitDto([void updates(CreateCompetencyUnitDtoBuilder b)]) = _$CreateCompetencyUnitDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateCompetencyUnitDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateCompetencyUnitDto> get serializer => _$CreateCompetencyUnitDtoSerializer();
}

class _$CreateCompetencyUnitDtoSerializer implements PrimitiveSerializer<CreateCompetencyUnitDto> {
  @override
  final Iterable<Type> types = const [CreateCompetencyUnitDto, _$CreateCompetencyUnitDto];

  @override
  final String wireName = r'CreateCompetencyUnitDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateCompetencyUnitDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    if (object.code != null) {
      yield r'code';
      yield serializers.serialize(
        object.code,
        specifiedType: const FullType(String),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.programId != null) {
      yield r'program_id';
      yield serializers.serialize(
        object.programId,
        specifiedType: const FullType(String),
      );
    }
    if (object.level != null) {
      yield r'level';
      yield serializers.serialize(
        object.level,
        specifiedType: const FullType(num),
      );
    }
    if (object.creditHours != null) {
      yield r'credit_hours';
      yield serializers.serialize(
        object.creditHours,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateCompetencyUnitDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CreateCompetencyUnitDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.code = valueDes;
          break;
        case r'description':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.description = valueDes;
          break;
        case r'program_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.programId = valueDes;
          break;
        case r'level':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.level = valueDes;
          break;
        case r'credit_hours':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.creditHours = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateCompetencyUnitDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateCompetencyUnitDtoBuilder();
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

