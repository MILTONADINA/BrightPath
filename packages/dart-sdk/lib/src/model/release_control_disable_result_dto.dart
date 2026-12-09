//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'release_control_disable_result_dto.g.dart';

/// ReleaseControlDisableResultDto
///
/// Properties:
/// * [receiptId]
/// * [intentId]
/// * [action]
/// * [result]
/// * [reasons]
/// * [manifestId]
/// * [generation]
/// * [createdAt]
/// * [durable] - False when only the pre-admitted local policy applied.
@BuiltValue()
abstract class ReleaseControlDisableResultDto
    implements
        Built<
          ReleaseControlDisableResultDto,
          ReleaseControlDisableResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'receipt_id')
  String get receiptId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'action')
  ReleaseControlDisableResultDtoActionEnum get action;
  // enum actionEnum {  ADMIT,  ACTIVATE,  ROLLBACK,  EMERGENCY_DISABLE,  };

  @BuiltValueField(wireName: r'result')
  ReleaseControlDisableResultDtoResultEnum get result;
  // enum resultEnum {  ADMITTED,  REFUSED,  ACTIVATED,  DENIED,  DISABLED,  };

  @BuiltValueField(wireName: r'reasons')
  BuiltList<String> get reasons;

  @BuiltValueField(wireName: r'manifest_id')
  String? get manifestId;

  @BuiltValueField(wireName: r'generation')
  JsonObject? get generation;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  /// False when only the pre-admitted local policy applied.
  @BuiltValueField(wireName: r'durable')
  bool get durable;

  ReleaseControlDisableResultDto._();

  factory ReleaseControlDisableResultDto([
    void updates(ReleaseControlDisableResultDtoBuilder b),
  ]) = _$ReleaseControlDisableResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReleaseControlDisableResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReleaseControlDisableResultDto> get serializer =>
      _$ReleaseControlDisableResultDtoSerializer();
}

class _$ReleaseControlDisableResultDtoSerializer
    implements PrimitiveSerializer<ReleaseControlDisableResultDto> {
  @override
  final Iterable<Type> types = const [
    ReleaseControlDisableResultDto,
    _$ReleaseControlDisableResultDto,
  ];

  @override
  final String wireName = r'ReleaseControlDisableResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReleaseControlDisableResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'receipt_id';
    yield serializers.serialize(
      object.receiptId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(ReleaseControlDisableResultDtoActionEnum),
    );
    yield r'result';
    yield serializers.serialize(
      object.result,
      specifiedType: const FullType(ReleaseControlDisableResultDtoResultEnum),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    if (object.manifestId != null) {
      yield r'manifest_id';
      yield serializers.serialize(
        object.manifestId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.generation != null) {
      yield r'generation';
      yield serializers.serialize(
        object.generation,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'durable';
    yield serializers.serialize(
      object.durable,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReleaseControlDisableResultDto object, {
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
    required ReleaseControlDisableResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'receipt_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receiptId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'action':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ReleaseControlDisableResultDtoActionEnum,
                    ),
                  )
                  as ReleaseControlDisableResultDtoActionEnum;
          result.action = valueDes;
          break;
        case r'result':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ReleaseControlDisableResultDtoResultEnum,
                    ),
                  )
                  as ReleaseControlDisableResultDtoResultEnum;
          result.result = valueDes;
          break;
        case r'reasons':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.reasons.replace(valueDes);
          break;
        case r'manifest_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.manifestId = valueDes;
          break;
        case r'generation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.generation = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'durable':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.durable = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReleaseControlDisableResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReleaseControlDisableResultDtoBuilder();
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

class ReleaseControlDisableResultDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ADMIT')
  static const ReleaseControlDisableResultDtoActionEnum ADMIT =
      _$releaseControlDisableResultDtoActionEnum_ADMIT;
  @BuiltValueEnumConst(wireName: r'ACTIVATE')
  static const ReleaseControlDisableResultDtoActionEnum ACTIVATE =
      _$releaseControlDisableResultDtoActionEnum_ACTIVATE;
  @BuiltValueEnumConst(wireName: r'ROLLBACK')
  static const ReleaseControlDisableResultDtoActionEnum ROLLBACK =
      _$releaseControlDisableResultDtoActionEnum_ROLLBACK;
  @BuiltValueEnumConst(wireName: r'EMERGENCY_DISABLE')
  static const ReleaseControlDisableResultDtoActionEnum EMERGENCY_DISABLE =
      _$releaseControlDisableResultDtoActionEnum_EMERGENCY_DISABLE;

  static Serializer<ReleaseControlDisableResultDtoActionEnum> get serializer =>
      _$releaseControlDisableResultDtoActionEnumSerializer;

  const ReleaseControlDisableResultDtoActionEnum._(String name) : super(name);

  static BuiltSet<ReleaseControlDisableResultDtoActionEnum> get values =>
      _$releaseControlDisableResultDtoActionEnumValues;
  static ReleaseControlDisableResultDtoActionEnum valueOf(String name) =>
      _$releaseControlDisableResultDtoActionEnumValueOf(name);
}

class ReleaseControlDisableResultDtoResultEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ADMITTED')
  static const ReleaseControlDisableResultDtoResultEnum ADMITTED =
      _$releaseControlDisableResultDtoResultEnum_ADMITTED;
  @BuiltValueEnumConst(wireName: r'REFUSED')
  static const ReleaseControlDisableResultDtoResultEnum REFUSED =
      _$releaseControlDisableResultDtoResultEnum_REFUSED;
  @BuiltValueEnumConst(wireName: r'ACTIVATED')
  static const ReleaseControlDisableResultDtoResultEnum ACTIVATED =
      _$releaseControlDisableResultDtoResultEnum_ACTIVATED;
  @BuiltValueEnumConst(wireName: r'DENIED')
  static const ReleaseControlDisableResultDtoResultEnum DENIED =
      _$releaseControlDisableResultDtoResultEnum_DENIED;
  @BuiltValueEnumConst(wireName: r'DISABLED')
  static const ReleaseControlDisableResultDtoResultEnum DISABLED =
      _$releaseControlDisableResultDtoResultEnum_DISABLED;

  static Serializer<ReleaseControlDisableResultDtoResultEnum> get serializer =>
      _$releaseControlDisableResultDtoResultEnumSerializer;

  const ReleaseControlDisableResultDtoResultEnum._(String name) : super(name);

  static BuiltSet<ReleaseControlDisableResultDtoResultEnum> get values =>
      _$releaseControlDisableResultDtoResultEnumValues;
  static ReleaseControlDisableResultDtoResultEnum valueOf(String name) =>
      _$releaseControlDisableResultDtoResultEnumValueOf(name);
}
