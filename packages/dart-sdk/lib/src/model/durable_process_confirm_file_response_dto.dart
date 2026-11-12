//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_confirm_file_response_dto.g.dart';

/// DurableProcessConfirmFileResponseDto
///
/// Properties:
/// * [fileId] - File object id
/// * [state] - The only state confirmation can produce
/// * [replayed] - True when this call replayed an earlier confirmation
@BuiltValue()
abstract class DurableProcessConfirmFileResponseDto
    implements
        Built<
          DurableProcessConfirmFileResponseDto,
          DurableProcessConfirmFileResponseDtoBuilder
        > {
  /// File object id
  @BuiltValueField(wireName: r'file_id')
  String get fileId;

  /// The only state confirmation can produce
  @BuiltValueField(wireName: r'state')
  DurableProcessConfirmFileResponseDtoStateEnum get state;
  // enum stateEnum {  QUARANTINED,  };

  /// True when this call replayed an earlier confirmation
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  DurableProcessConfirmFileResponseDto._();

  factory DurableProcessConfirmFileResponseDto([
    void updates(DurableProcessConfirmFileResponseDtoBuilder b),
  ]) = _$DurableProcessConfirmFileResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessConfirmFileResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessConfirmFileResponseDto> get serializer =>
      _$DurableProcessConfirmFileResponseDtoSerializer();
}

class _$DurableProcessConfirmFileResponseDtoSerializer
    implements PrimitiveSerializer<DurableProcessConfirmFileResponseDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessConfirmFileResponseDto,
    _$DurableProcessConfirmFileResponseDto,
  ];

  @override
  final String wireName = r'DurableProcessConfirmFileResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessConfirmFileResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'file_id';
    yield serializers.serialize(
      object.fileId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        DurableProcessConfirmFileResponseDtoStateEnum,
      ),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DurableProcessConfirmFileResponseDto object, {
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
    required DurableProcessConfirmFileResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'file_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.fileId = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              DurableProcessConfirmFileResponseDtoStateEnum,
            ),
          ) as DurableProcessConfirmFileResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'replayed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DurableProcessConfirmFileResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessConfirmFileResponseDtoBuilder();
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

class DurableProcessConfirmFileResponseDtoStateEnum extends EnumClass {
  /// The only state confirmation can produce
  @BuiltValueEnumConst(wireName: r'QUARANTINED')
  static const DurableProcessConfirmFileResponseDtoStateEnum QUARANTINED =
      _$durableProcessConfirmFileResponseDtoStateEnum_QUARANTINED;

  static Serializer<DurableProcessConfirmFileResponseDtoStateEnum>
  get serializer => _$durableProcessConfirmFileResponseDtoStateEnumSerializer;

  const DurableProcessConfirmFileResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<DurableProcessConfirmFileResponseDtoStateEnum> get values =>
      _$durableProcessConfirmFileResponseDtoStateEnumValues;
  static DurableProcessConfirmFileResponseDtoStateEnum valueOf(String name) =>
      _$durableProcessConfirmFileResponseDtoStateEnumValueOf(name);
}
