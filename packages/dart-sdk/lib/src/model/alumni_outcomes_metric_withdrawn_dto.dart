//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_outcomes_metric_withdrawn_dto.g.dart';

/// AlumniOutcomesMetricWithdrawnDto
///
/// Properties:
/// * [id]
/// * [state]
/// * [version]
@BuiltValue()
abstract class AlumniOutcomesMetricWithdrawnDto
    implements
        Built<
          AlumniOutcomesMetricWithdrawnDto,
          AlumniOutcomesMetricWithdrawnDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'state')
  AlumniOutcomesMetricWithdrawnDtoStateEnum get state;
  // enum stateEnum {  WITHDRAWN,  };

  @BuiltValueField(wireName: r'version')
  num get version;

  AlumniOutcomesMetricWithdrawnDto._();

  factory AlumniOutcomesMetricWithdrawnDto([
    void updates(AlumniOutcomesMetricWithdrawnDtoBuilder b),
  ]) = _$AlumniOutcomesMetricWithdrawnDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOutcomesMetricWithdrawnDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOutcomesMetricWithdrawnDto> get serializer =>
      _$AlumniOutcomesMetricWithdrawnDtoSerializer();
}

class _$AlumniOutcomesMetricWithdrawnDtoSerializer
    implements PrimitiveSerializer<AlumniOutcomesMetricWithdrawnDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOutcomesMetricWithdrawnDto,
    _$AlumniOutcomesMetricWithdrawnDto,
  ];

  @override
  final String wireName = r'AlumniOutcomesMetricWithdrawnDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOutcomesMetricWithdrawnDto object, {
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
      specifiedType: const FullType(AlumniOutcomesMetricWithdrawnDtoStateEnum),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOutcomesMetricWithdrawnDto object, {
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
    required AlumniOutcomesMetricWithdrawnDtoBuilder result,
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
                      AlumniOutcomesMetricWithdrawnDtoStateEnum,
                    ),
                  )
                  as AlumniOutcomesMetricWithdrawnDtoStateEnum;
          result.state = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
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
  AlumniOutcomesMetricWithdrawnDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOutcomesMetricWithdrawnDtoBuilder();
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

class AlumniOutcomesMetricWithdrawnDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'WITHDRAWN')
  static const AlumniOutcomesMetricWithdrawnDtoStateEnum WITHDRAWN =
      _$alumniOutcomesMetricWithdrawnDtoStateEnum_WITHDRAWN;

  static Serializer<AlumniOutcomesMetricWithdrawnDtoStateEnum> get serializer =>
      _$alumniOutcomesMetricWithdrawnDtoStateEnumSerializer;

  const AlumniOutcomesMetricWithdrawnDtoStateEnum._(String name) : super(name);

  static BuiltSet<AlumniOutcomesMetricWithdrawnDtoStateEnum> get values =>
      _$alumniOutcomesMetricWithdrawnDtoStateEnumValues;
  static AlumniOutcomesMetricWithdrawnDtoStateEnum valueOf(String name) =>
      _$alumniOutcomesMetricWithdrawnDtoStateEnumValueOf(name);
}
