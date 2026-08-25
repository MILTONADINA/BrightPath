//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'entitlements_increment_usage_dto.g.dart';

/// EntitlementsIncrementUsageDto
///
/// Properties:
/// * [counterKey] - Usage counter key to increment
/// * [incrementBy] - Amount to increment by (defaults to 1)
@BuiltValue()
abstract class EntitlementsIncrementUsageDto
    implements
        Built<
          EntitlementsIncrementUsageDto,
          EntitlementsIncrementUsageDtoBuilder
        > {
  /// Usage counter key to increment
  @BuiltValueField(wireName: r'counterKey')
  EntitlementsIncrementUsageDtoCounterKeyEnum get counterKey;
  // enum counterKeyEnum {  max_students,  max_staff,  max_classes,  sms_messages,  email_messages,  whatsapp_messages,  storage_gb,  api_calls,  email_sends,  bulk_imports,  reports_generated,  ai_messages,  ai_homework,  ai_translations,  sms_sent,  };

  /// Amount to increment by (defaults to 1)
  @BuiltValueField(wireName: r'incrementBy')
  num? get incrementBy;

  EntitlementsIncrementUsageDto._();

  factory EntitlementsIncrementUsageDto([
    void updates(EntitlementsIncrementUsageDtoBuilder b),
  ]) = _$EntitlementsIncrementUsageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EntitlementsIncrementUsageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EntitlementsIncrementUsageDto> get serializer =>
      _$EntitlementsIncrementUsageDtoSerializer();
}

class _$EntitlementsIncrementUsageDtoSerializer
    implements PrimitiveSerializer<EntitlementsIncrementUsageDto> {
  @override
  final Iterable<Type> types = const [
    EntitlementsIncrementUsageDto,
    _$EntitlementsIncrementUsageDto,
  ];

  @override
  final String wireName = r'EntitlementsIncrementUsageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EntitlementsIncrementUsageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'counterKey';
    yield serializers.serialize(
      object.counterKey,
      specifiedType: const FullType(
        EntitlementsIncrementUsageDtoCounterKeyEnum,
      ),
    );
    if (object.incrementBy != null) {
      yield r'incrementBy';
      yield serializers.serialize(
        object.incrementBy,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    EntitlementsIncrementUsageDto object, {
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
    required EntitlementsIncrementUsageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'counterKey':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EntitlementsIncrementUsageDtoCounterKeyEnum,
                    ),
                  )
                  as EntitlementsIncrementUsageDtoCounterKeyEnum;
          result.counterKey = valueDes;
          break;
        case r'incrementBy':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.incrementBy = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EntitlementsIncrementUsageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EntitlementsIncrementUsageDtoBuilder();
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

class EntitlementsIncrementUsageDtoCounterKeyEnum extends EnumClass {
  /// Usage counter key to increment
  @BuiltValueEnumConst(wireName: r'max_students')
  static const EntitlementsIncrementUsageDtoCounterKeyEnum maxStudents =
      _$entitlementsIncrementUsageDtoCounterKeyEnum_maxStudents;

  /// Usage counter key to increment
  @BuiltValueEnumConst(wireName: r'max_staff')
  static const EntitlementsIncrementUsageDtoCounterKeyEnum maxStaff =
      _$entitlementsIncrementUsageDtoCounterKeyEnum_maxStaff;

  /// Usage counter key to increment
  @BuiltValueEnumConst(wireName: r'max_classes')
  static const EntitlementsIncrementUsageDtoCounterKeyEnum maxClasses =
      _$entitlementsIncrementUsageDtoCounterKeyEnum_maxClasses;

  /// Usage counter key to increment
  @BuiltValueEnumConst(wireName: r'sms_messages')
  static const EntitlementsIncrementUsageDtoCounterKeyEnum smsMessages =
      _$entitlementsIncrementUsageDtoCounterKeyEnum_smsMessages;

  /// Usage counter key to increment
  @BuiltValueEnumConst(wireName: r'email_messages')
  static const EntitlementsIncrementUsageDtoCounterKeyEnum emailMessages =
      _$entitlementsIncrementUsageDtoCounterKeyEnum_emailMessages;

  /// Usage counter key to increment
  @BuiltValueEnumConst(wireName: r'whatsapp_messages')
  static const EntitlementsIncrementUsageDtoCounterKeyEnum whatsappMessages =
      _$entitlementsIncrementUsageDtoCounterKeyEnum_whatsappMessages;

  /// Usage counter key to increment
  @BuiltValueEnumConst(wireName: r'storage_gb')
  static const EntitlementsIncrementUsageDtoCounterKeyEnum storageGb =
      _$entitlementsIncrementUsageDtoCounterKeyEnum_storageGb;

  /// Usage counter key to increment
  @BuiltValueEnumConst(wireName: r'api_calls')
  static const EntitlementsIncrementUsageDtoCounterKeyEnum apiCalls =
      _$entitlementsIncrementUsageDtoCounterKeyEnum_apiCalls;

  /// Usage counter key to increment
  @BuiltValueEnumConst(wireName: r'email_sends')
  static const EntitlementsIncrementUsageDtoCounterKeyEnum emailSends =
      _$entitlementsIncrementUsageDtoCounterKeyEnum_emailSends;

  /// Usage counter key to increment
  @BuiltValueEnumConst(wireName: r'bulk_imports')
  static const EntitlementsIncrementUsageDtoCounterKeyEnum bulkImports =
      _$entitlementsIncrementUsageDtoCounterKeyEnum_bulkImports;

  /// Usage counter key to increment
  @BuiltValueEnumConst(wireName: r'reports_generated')
  static const EntitlementsIncrementUsageDtoCounterKeyEnum reportsGenerated =
      _$entitlementsIncrementUsageDtoCounterKeyEnum_reportsGenerated;

  /// Usage counter key to increment
  @BuiltValueEnumConst(wireName: r'ai_messages')
  static const EntitlementsIncrementUsageDtoCounterKeyEnum aiMessages =
      _$entitlementsIncrementUsageDtoCounterKeyEnum_aiMessages;

  /// Usage counter key to increment
  @BuiltValueEnumConst(wireName: r'ai_homework')
  static const EntitlementsIncrementUsageDtoCounterKeyEnum aiHomework =
      _$entitlementsIncrementUsageDtoCounterKeyEnum_aiHomework;

  /// Usage counter key to increment
  @BuiltValueEnumConst(wireName: r'ai_translations')
  static const EntitlementsIncrementUsageDtoCounterKeyEnum aiTranslations =
      _$entitlementsIncrementUsageDtoCounterKeyEnum_aiTranslations;

  /// Usage counter key to increment
  @BuiltValueEnumConst(wireName: r'sms_sent')
  static const EntitlementsIncrementUsageDtoCounterKeyEnum smsSent =
      _$entitlementsIncrementUsageDtoCounterKeyEnum_smsSent;

  static Serializer<EntitlementsIncrementUsageDtoCounterKeyEnum>
  get serializer => _$entitlementsIncrementUsageDtoCounterKeyEnumSerializer;

  const EntitlementsIncrementUsageDtoCounterKeyEnum._(String name)
    : super(name);

  static BuiltSet<EntitlementsIncrementUsageDtoCounterKeyEnum> get values =>
      _$entitlementsIncrementUsageDtoCounterKeyEnumValues;
  static EntitlementsIncrementUsageDtoCounterKeyEnum valueOf(String name) =>
      _$entitlementsIncrementUsageDtoCounterKeyEnumValueOf(name);
}
