//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'configured_roster_entry_dto.g.dart';

/// ConfiguredRosterEntryDto
///
/// Properties:
/// * [learnerId]
/// * [status]
@BuiltValue()
abstract class ConfiguredRosterEntryDto
    implements
        Built<ConfiguredRosterEntryDto, ConfiguredRosterEntryDtoBuilder> {
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'status')
  ConfiguredRosterEntryDtoStatusEnum get status;
  // enum statusEnum {  UNMARKED,  PRESENT,  ABSENT,  EXCUSED,  };

  ConfiguredRosterEntryDto._();

  factory ConfiguredRosterEntryDto([
    void updates(ConfiguredRosterEntryDtoBuilder b),
  ]) = _$ConfiguredRosterEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConfiguredRosterEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConfiguredRosterEntryDto> get serializer =>
      _$ConfiguredRosterEntryDtoSerializer();
}

class _$ConfiguredRosterEntryDtoSerializer
    implements PrimitiveSerializer<ConfiguredRosterEntryDto> {
  @override
  final Iterable<Type> types = const [
    ConfiguredRosterEntryDto,
    _$ConfiguredRosterEntryDto,
  ];

  @override
  final String wireName = r'ConfiguredRosterEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConfiguredRosterEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(ConfiguredRosterEntryDtoStatusEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConfiguredRosterEntryDto object, {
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
    required ConfiguredRosterEntryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ConfiguredRosterEntryDtoStatusEnum,
                    ),
                  )
                  as ConfiguredRosterEntryDtoStatusEnum;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConfiguredRosterEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConfiguredRosterEntryDtoBuilder();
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

class ConfiguredRosterEntryDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'UNMARKED')
  static const ConfiguredRosterEntryDtoStatusEnum UNMARKED =
      _$configuredRosterEntryDtoStatusEnum_UNMARKED;
  @BuiltValueEnumConst(wireName: r'PRESENT')
  static const ConfiguredRosterEntryDtoStatusEnum PRESENT =
      _$configuredRosterEntryDtoStatusEnum_PRESENT;
  @BuiltValueEnumConst(wireName: r'ABSENT')
  static const ConfiguredRosterEntryDtoStatusEnum ABSENT =
      _$configuredRosterEntryDtoStatusEnum_ABSENT;
  @BuiltValueEnumConst(wireName: r'EXCUSED')
  static const ConfiguredRosterEntryDtoStatusEnum EXCUSED =
      _$configuredRosterEntryDtoStatusEnum_EXCUSED;

  static Serializer<ConfiguredRosterEntryDtoStatusEnum> get serializer =>
      _$configuredRosterEntryDtoStatusEnumSerializer;

  const ConfiguredRosterEntryDtoStatusEnum._(String name) : super(name);

  static BuiltSet<ConfiguredRosterEntryDtoStatusEnum> get values =>
      _$configuredRosterEntryDtoStatusEnumValues;
  static ConfiguredRosterEntryDtoStatusEnum valueOf(String name) =>
      _$configuredRosterEntryDtoStatusEnumValueOf(name);
}
