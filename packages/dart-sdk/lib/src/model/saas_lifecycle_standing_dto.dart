//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/saas_lifecycle_standing_payment_dto.dart';
import 'package:brightpath_api/src/model/saas_lifecycle_standing_notice_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/saas_lifecycle_standing_cancellation_dto.dart';
import 'package:brightpath_api/src/model/saas_lifecycle_term_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'saas_lifecycle_standing_dto.g.dart';

/// SaasLifecycleStandingDto
///
/// Properties:
/// * [id]
/// * [status]
/// * [version]
/// * [timezone]
/// * [currentPeriodStart]
/// * [currentPeriodEnd]
/// * [currentTerm]
/// * [policyVersion]
/// * [notices]
/// * [payment]
/// * [cancellation]
/// * [admittedOperations]
@BuiltValue()
abstract class SaasLifecycleStandingDto
    implements
        Built<SaasLifecycleStandingDto, SaasLifecycleStandingDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'timezone')
  String get timezone;

  @BuiltValueField(wireName: r'current_period_start')
  DateTime? get currentPeriodStart;

  @BuiltValueField(wireName: r'current_period_end')
  DateTime? get currentPeriodEnd;

  @BuiltValueField(wireName: r'current_term')
  SaasLifecycleTermViewDto? get currentTerm;

  @BuiltValueField(wireName: r'policy_version')
  String? get policyVersion;

  @BuiltValueField(wireName: r'notices')
  BuiltList<SaasLifecycleStandingNoticeDto> get notices;

  @BuiltValueField(wireName: r'payment')
  SaasLifecycleStandingPaymentDto? get payment;

  @BuiltValueField(wireName: r'cancellation')
  SaasLifecycleStandingCancellationDto? get cancellation;

  @BuiltValueField(wireName: r'admitted_operations')
  BuiltList<String> get admittedOperations;

  SaasLifecycleStandingDto._();

  factory SaasLifecycleStandingDto([
    void updates(SaasLifecycleStandingDtoBuilder b),
  ]) = _$SaasLifecycleStandingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaasLifecycleStandingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaasLifecycleStandingDto> get serializer =>
      _$SaasLifecycleStandingDtoSerializer();
}

class _$SaasLifecycleStandingDtoSerializer
    implements PrimitiveSerializer<SaasLifecycleStandingDto> {
  @override
  final Iterable<Type> types = const [
    SaasLifecycleStandingDto,
    _$SaasLifecycleStandingDto,
  ];

  @override
  final String wireName = r'SaasLifecycleStandingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaasLifecycleStandingDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'timezone';
    yield serializers.serialize(
      object.timezone,
      specifiedType: const FullType(String),
    );
    yield r'current_period_start';
    yield object.currentPeriodStart == null
        ? null
        : serializers.serialize(
            object.currentPeriodStart,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'current_period_end';
    yield object.currentPeriodEnd == null
        ? null
        : serializers.serialize(
            object.currentPeriodEnd,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'current_term';
    yield object.currentTerm == null
        ? null
        : serializers.serialize(
            object.currentTerm,
            specifiedType: const FullType.nullable(SaasLifecycleTermViewDto),
          );
    yield r'policy_version';
    yield object.policyVersion == null
        ? null
        : serializers.serialize(
            object.policyVersion,
            specifiedType: const FullType.nullable(String),
          );
    yield r'notices';
    yield serializers.serialize(
      object.notices,
      specifiedType: const FullType(BuiltList, [
        FullType(SaasLifecycleStandingNoticeDto),
      ]),
    );
    yield r'payment';
    yield object.payment == null
        ? null
        : serializers.serialize(
            object.payment,
            specifiedType: const FullType.nullable(
              SaasLifecycleStandingPaymentDto,
            ),
          );
    yield r'cancellation';
    yield object.cancellation == null
        ? null
        : serializers.serialize(
            object.cancellation,
            specifiedType: const FullType.nullable(
              SaasLifecycleStandingCancellationDto,
            ),
          );
    yield r'admitted_operations';
    yield serializers.serialize(
      object.admittedOperations,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SaasLifecycleStandingDto object, {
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
    required SaasLifecycleStandingDtoBuilder result,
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'timezone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.timezone = valueDes;
          break;
        case r'current_period_start':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.currentPeriodStart = valueDes;
          break;
        case r'current_period_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.currentPeriodEnd = valueDes;
          break;
        case r'current_term':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      SaasLifecycleTermViewDto,
                    ),
                  )
                  as SaasLifecycleTermViewDto?;
          if (valueDes == null) continue;
          result.currentTerm.replace(valueDes);
          break;
        case r'policy_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.policyVersion = valueDes;
          break;
        case r'notices':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(SaasLifecycleStandingNoticeDto),
                    ]),
                  )
                  as BuiltList<SaasLifecycleStandingNoticeDto>;
          result.notices.replace(valueDes);
          break;
        case r'payment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      SaasLifecycleStandingPaymentDto,
                    ),
                  )
                  as SaasLifecycleStandingPaymentDto?;
          if (valueDes == null) continue;
          result.payment.replace(valueDes);
          break;
        case r'cancellation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      SaasLifecycleStandingCancellationDto,
                    ),
                  )
                  as SaasLifecycleStandingCancellationDto?;
          if (valueDes == null) continue;
          result.cancellation.replace(valueDes);
          break;
        case r'admitted_operations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.admittedOperations.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SaasLifecycleStandingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaasLifecycleStandingDtoBuilder();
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
