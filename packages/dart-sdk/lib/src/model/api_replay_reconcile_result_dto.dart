//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_replay_reconcile_result_dto.g.dart';

/// ApiReplayReconcileResultDto
///
/// Properties:
/// * [state]
@BuiltValue()
abstract class ApiReplayReconcileResultDto
    implements
        Built<ApiReplayReconcileResultDto, ApiReplayReconcileResultDtoBuilder> {
  @BuiltValueField(wireName: r'state')
  ApiReplayReconcileResultDtoStateEnum get state;
  // enum stateEnum {  INDETERMINATE,  CONFIRMED,  FAILED,  RESERVED,  };

  ApiReplayReconcileResultDto._();

  factory ApiReplayReconcileResultDto([
    void updates(ApiReplayReconcileResultDtoBuilder b),
  ]) = _$ApiReplayReconcileResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiReplayReconcileResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiReplayReconcileResultDto> get serializer =>
      _$ApiReplayReconcileResultDtoSerializer();
}

class _$ApiReplayReconcileResultDtoSerializer
    implements PrimitiveSerializer<ApiReplayReconcileResultDto> {
  @override
  final Iterable<Type> types = const [
    ApiReplayReconcileResultDto,
    _$ApiReplayReconcileResultDto,
  ];

  @override
  final String wireName = r'ApiReplayReconcileResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiReplayReconcileResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(ApiReplayReconcileResultDtoStateEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiReplayReconcileResultDto object, {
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
    required ApiReplayReconcileResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ApiReplayReconcileResultDtoStateEnum,
                    ),
                  )
                  as ApiReplayReconcileResultDtoStateEnum;
          result.state = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiReplayReconcileResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiReplayReconcileResultDtoBuilder();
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

class ApiReplayReconcileResultDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'INDETERMINATE')
  static const ApiReplayReconcileResultDtoStateEnum INDETERMINATE =
      _$apiReplayReconcileResultDtoStateEnum_INDETERMINATE;
  @BuiltValueEnumConst(wireName: r'CONFIRMED')
  static const ApiReplayReconcileResultDtoStateEnum CONFIRMED =
      _$apiReplayReconcileResultDtoStateEnum_CONFIRMED;
  @BuiltValueEnumConst(wireName: r'FAILED')
  static const ApiReplayReconcileResultDtoStateEnum FAILED =
      _$apiReplayReconcileResultDtoStateEnum_FAILED;
  @BuiltValueEnumConst(wireName: r'RESERVED')
  static const ApiReplayReconcileResultDtoStateEnum RESERVED =
      _$apiReplayReconcileResultDtoStateEnum_RESERVED;

  static Serializer<ApiReplayReconcileResultDtoStateEnum> get serializer =>
      _$apiReplayReconcileResultDtoStateEnumSerializer;

  const ApiReplayReconcileResultDtoStateEnum._(String name) : super(name);

  static BuiltSet<ApiReplayReconcileResultDtoStateEnum> get values =>
      _$apiReplayReconcileResultDtoStateEnumValues;
  static ApiReplayReconcileResultDtoStateEnum valueOf(String name) =>
      _$apiReplayReconcileResultDtoStateEnumValueOf(name);
}
