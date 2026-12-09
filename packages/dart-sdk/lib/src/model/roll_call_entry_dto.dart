//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'roll_call_entry_dto.g.dart';

/// RollCallEntryDto
///
/// Properties:
/// * [learnerId] - Learner on the roster
/// * [status]
@BuiltValue()
abstract class RollCallEntryDto
    implements Built<RollCallEntryDto, RollCallEntryDtoBuilder> {
  /// Learner on the roster
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'status')
  RollCallEntryDtoStatusEnum get status;
  // enum statusEnum {  UNMARKED,  PRESENT_OBSERVED,  NOT_SEEN,  };

  RollCallEntryDto._();

  factory RollCallEntryDto([void updates(RollCallEntryDtoBuilder b)]) =
      _$RollCallEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RollCallEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RollCallEntryDto> get serializer =>
      _$RollCallEntryDtoSerializer();
}

class _$RollCallEntryDtoSerializer
    implements PrimitiveSerializer<RollCallEntryDto> {
  @override
  final Iterable<Type> types = const [RollCallEntryDto, _$RollCallEntryDto];

  @override
  final String wireName = r'RollCallEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RollCallEntryDto object, {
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
      specifiedType: const FullType(RollCallEntryDtoStatusEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RollCallEntryDto object, {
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
    required RollCallEntryDtoBuilder result,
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
                    specifiedType: const FullType(RollCallEntryDtoStatusEnum),
                  )
                  as RollCallEntryDtoStatusEnum;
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
  RollCallEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RollCallEntryDtoBuilder();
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

class RollCallEntryDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'UNMARKED')
  static const RollCallEntryDtoStatusEnum UNMARKED =
      _$rollCallEntryDtoStatusEnum_UNMARKED;
  @BuiltValueEnumConst(wireName: r'PRESENT_OBSERVED')
  static const RollCallEntryDtoStatusEnum PRESENT_OBSERVED =
      _$rollCallEntryDtoStatusEnum_PRESENT_OBSERVED;
  @BuiltValueEnumConst(wireName: r'NOT_SEEN')
  static const RollCallEntryDtoStatusEnum NOT_SEEN =
      _$rollCallEntryDtoStatusEnum_NOT_SEEN;

  static Serializer<RollCallEntryDtoStatusEnum> get serializer =>
      _$rollCallEntryDtoStatusEnumSerializer;

  const RollCallEntryDtoStatusEnum._(String name) : super(name);

  static BuiltSet<RollCallEntryDtoStatusEnum> get values =>
      _$rollCallEntryDtoStatusEnumValues;
  static RollCallEntryDtoStatusEnum valueOf(String name) =>
      _$rollCallEntryDtoStatusEnumValueOf(name);
}
