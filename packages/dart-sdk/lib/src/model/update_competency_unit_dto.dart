//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_competency_unit_dto.g.dart';

/// UpdateCompetencyUnitDto
///
/// Properties:
/// * [name] - Unit name
/// * [code] - Code
/// * [description] - Description
/// * [level] - Level
/// * [creditHours] - Credit hours
/// * [isActive] - Active status
@BuiltValue()
abstract class UpdateCompetencyUnitDto implements Built<UpdateCompetencyUnitDto, UpdateCompetencyUnitDtoBuilder> {
  /// Unit name
  @BuiltValueField(wireName: r'name')
  String? get name;

  /// Code
  @BuiltValueField(wireName: r'code')
  String? get code;

  /// Description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Level
  @BuiltValueField(wireName: r'level')
  num? get level;

  /// Credit hours
  @BuiltValueField(wireName: r'credit_hours')
  num? get creditHours;

  /// Active status
  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  UpdateCompetencyUnitDto._();

  factory UpdateCompetencyUnitDto([void updates(UpdateCompetencyUnitDtoBuilder b)]) = _$UpdateCompetencyUnitDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateCompetencyUnitDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateCompetencyUnitDto> get serializer => _$UpdateCompetencyUnitDtoSerializer();
}

class _$UpdateCompetencyUnitDtoSerializer implements PrimitiveSerializer<UpdateCompetencyUnitDto> {
  @override
  final Iterable<Type> types = const [UpdateCompetencyUnitDto, _$UpdateCompetencyUnitDto];

  @override
  final String wireName = r'UpdateCompetencyUnitDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateCompetencyUnitDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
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
    if (object.isActive != null) {
      yield r'is_active';
      yield serializers.serialize(
        object.isActive,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateCompetencyUnitDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required UpdateCompetencyUnitDtoBuilder result,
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
        case r'is_active':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.isActive = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateCompetencyUnitDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateCompetencyUnitDtoBuilder();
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

