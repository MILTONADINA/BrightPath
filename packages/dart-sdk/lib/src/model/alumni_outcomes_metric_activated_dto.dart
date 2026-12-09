//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_outcomes_metric_activated_dto.g.dart';

/// AlumniOutcomesMetricActivatedDto
///
/// Properties:
/// * [id]
/// * [state]
/// * [version]
@BuiltValue()
abstract class AlumniOutcomesMetricActivatedDto
    implements
        Built<
          AlumniOutcomesMetricActivatedDto,
          AlumniOutcomesMetricActivatedDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'state')
  AlumniOutcomesMetricActivatedDtoStateEnum get state;
  // enum stateEnum {  ACTIVE,  };

  @BuiltValueField(wireName: r'version')
  int get version;

  AlumniOutcomesMetricActivatedDto._();

  factory AlumniOutcomesMetricActivatedDto([
    void updates(AlumniOutcomesMetricActivatedDtoBuilder b),
  ]) = _$AlumniOutcomesMetricActivatedDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOutcomesMetricActivatedDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOutcomesMetricActivatedDto> get serializer =>
      _$AlumniOutcomesMetricActivatedDtoSerializer();
}

class _$AlumniOutcomesMetricActivatedDtoSerializer
    implements PrimitiveSerializer<AlumniOutcomesMetricActivatedDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOutcomesMetricActivatedDto,
    _$AlumniOutcomesMetricActivatedDto,
  ];

  @override
  final String wireName = r'AlumniOutcomesMetricActivatedDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOutcomesMetricActivatedDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(AlumniOutcomesMetricActivatedDtoStateEnum),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOutcomesMetricActivatedDto object, {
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
    required AlumniOutcomesMetricActivatedDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniOutcomesMetricActivatedDtoStateEnum,
                    ),
                  )
                  as AlumniOutcomesMetricActivatedDtoStateEnum;
          result.state = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOutcomesMetricActivatedDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOutcomesMetricActivatedDtoBuilder();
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

class AlumniOutcomesMetricActivatedDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACTIVE')
  static const AlumniOutcomesMetricActivatedDtoStateEnum ACTIVE =
      _$alumniOutcomesMetricActivatedDtoStateEnum_ACTIVE;

  static Serializer<AlumniOutcomesMetricActivatedDtoStateEnum> get serializer =>
      _$alumniOutcomesMetricActivatedDtoStateEnumSerializer;

  const AlumniOutcomesMetricActivatedDtoStateEnum._(String name) : super(name);

  static BuiltSet<AlumniOutcomesMetricActivatedDtoStateEnum> get values =>
      _$alumniOutcomesMetricActivatedDtoStateEnumValues;
  static AlumniOutcomesMetricActivatedDtoStateEnum valueOf(String name) =>
      _$alumniOutcomesMetricActivatedDtoStateEnumValueOf(name);
}
