//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'saas_lifecycle_standing_notice_dto.g.dart';

/// SaasLifecycleStandingNoticeDto
///
/// Properties:
/// * [code]
/// * [message]
/// * [effectiveAt]
/// * [retainedOperations] - FR-010 operations the tenant keeps while restricted (minimum-rights notice only)
@BuiltValue()
abstract class SaasLifecycleStandingNoticeDto
    implements
        Built<
          SaasLifecycleStandingNoticeDto,
          SaasLifecycleStandingNoticeDtoBuilder
        > {
  @BuiltValueField(wireName: r'code')
  SaasLifecycleStandingNoticeDtoCodeEnum get code;
  // enum codeEnum {  MINIMUM_RIGHTS_RETAINED,  CANCELLATION_EFFECTIVE,  PAYMENT_BEING_CONFIRMED,  };

  @BuiltValueField(wireName: r'message')
  String get message;

  @BuiltValueField(wireName: r'effective_at')
  DateTime? get effectiveAt;

  /// FR-010 operations the tenant keeps while restricted (minimum-rights notice only)
  @BuiltValueField(wireName: r'retained_operations')
  BuiltList<String>? get retainedOperations;

  SaasLifecycleStandingNoticeDto._();

  factory SaasLifecycleStandingNoticeDto([
    void updates(SaasLifecycleStandingNoticeDtoBuilder b),
  ]) = _$SaasLifecycleStandingNoticeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaasLifecycleStandingNoticeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaasLifecycleStandingNoticeDto> get serializer =>
      _$SaasLifecycleStandingNoticeDtoSerializer();
}

class _$SaasLifecycleStandingNoticeDtoSerializer
    implements PrimitiveSerializer<SaasLifecycleStandingNoticeDto> {
  @override
  final Iterable<Type> types = const [
    SaasLifecycleStandingNoticeDto,
    _$SaasLifecycleStandingNoticeDto,
  ];

  @override
  final String wireName = r'SaasLifecycleStandingNoticeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaasLifecycleStandingNoticeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(SaasLifecycleStandingNoticeDtoCodeEnum),
    );
    yield r'message';
    yield serializers.serialize(
      object.message,
      specifiedType: const FullType(String),
    );
    yield r'effective_at';
    yield object.effectiveAt == null
        ? null
        : serializers.serialize(
            object.effectiveAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    if (object.retainedOperations != null) {
      yield r'retained_operations';
      yield serializers.serialize(
        object.retainedOperations,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SaasLifecycleStandingNoticeDto object, {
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
    required SaasLifecycleStandingNoticeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SaasLifecycleStandingNoticeDtoCodeEnum,
                    ),
                  )
                  as SaasLifecycleStandingNoticeDtoCodeEnum;
          result.code = valueDes;
          break;
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.effectiveAt = valueDes;
          break;
        case r'retained_operations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.retainedOperations.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SaasLifecycleStandingNoticeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaasLifecycleStandingNoticeDtoBuilder();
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

class SaasLifecycleStandingNoticeDtoCodeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'MINIMUM_RIGHTS_RETAINED')
  static const SaasLifecycleStandingNoticeDtoCodeEnum MINIMUM_RIGHTS_RETAINED =
      _$saasLifecycleStandingNoticeDtoCodeEnum_MINIMUM_RIGHTS_RETAINED;
  @BuiltValueEnumConst(wireName: r'CANCELLATION_EFFECTIVE')
  static const SaasLifecycleStandingNoticeDtoCodeEnum CANCELLATION_EFFECTIVE =
      _$saasLifecycleStandingNoticeDtoCodeEnum_CANCELLATION_EFFECTIVE;
  @BuiltValueEnumConst(wireName: r'PAYMENT_BEING_CONFIRMED')
  static const SaasLifecycleStandingNoticeDtoCodeEnum PAYMENT_BEING_CONFIRMED =
      _$saasLifecycleStandingNoticeDtoCodeEnum_PAYMENT_BEING_CONFIRMED;

  static Serializer<SaasLifecycleStandingNoticeDtoCodeEnum> get serializer =>
      _$saasLifecycleStandingNoticeDtoCodeEnumSerializer;

  const SaasLifecycleStandingNoticeDtoCodeEnum._(String name) : super(name);

  static BuiltSet<SaasLifecycleStandingNoticeDtoCodeEnum> get values =>
      _$saasLifecycleStandingNoticeDtoCodeEnumValues;
  static SaasLifecycleStandingNoticeDtoCodeEnum valueOf(String name) =>
      _$saasLifecycleStandingNoticeDtoCodeEnumValueOf(name);
}
