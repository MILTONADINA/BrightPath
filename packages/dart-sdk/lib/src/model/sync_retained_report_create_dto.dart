//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sync_retained_report_create_dto.g.dart';

/// SyncRetainedReportCreateDto
///
/// Properties:
/// * [reportKind]
/// * [asOfIdentity]
/// * [intentId]
@BuiltValue()
abstract class SyncRetainedReportCreateDto
    implements
        Built<SyncRetainedReportCreateDto, SyncRetainedReportCreateDtoBuilder> {
  @BuiltValueField(wireName: r'report_kind')
  SyncRetainedReportCreateDtoReportKindEnum get reportKind;
  // enum reportKindEnum {  finance.export,  };

  @BuiltValueField(wireName: r'as_of_identity')
  String get asOfIdentity;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  SyncRetainedReportCreateDto._();

  factory SyncRetainedReportCreateDto(
          [void updates(SyncRetainedReportCreateDtoBuilder b)]) =
      _$SyncRetainedReportCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SyncRetainedReportCreateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SyncRetainedReportCreateDto> get serializer =>
      _$SyncRetainedReportCreateDtoSerializer();
}

class _$SyncRetainedReportCreateDtoSerializer
    implements PrimitiveSerializer<SyncRetainedReportCreateDto> {
  @override
  final Iterable<Type> types = const [
    SyncRetainedReportCreateDto,
    _$SyncRetainedReportCreateDto
  ];

  @override
  final String wireName = r'SyncRetainedReportCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SyncRetainedReportCreateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'report_kind';
    yield serializers.serialize(
      object.reportKind,
      specifiedType: const FullType(SyncRetainedReportCreateDtoReportKindEnum),
    );
    yield r'as_of_identity';
    yield serializers.serialize(
      object.asOfIdentity,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SyncRetainedReportCreateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required SyncRetainedReportCreateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'report_kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(SyncRetainedReportCreateDtoReportKindEnum),
          ) as SyncRetainedReportCreateDtoReportKindEnum;
          result.reportKind = valueDes;
          break;
        case r'as_of_identity':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.asOfIdentity = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SyncRetainedReportCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SyncRetainedReportCreateDtoBuilder();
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

class SyncRetainedReportCreateDtoReportKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'finance.export')
  static const SyncRetainedReportCreateDtoReportKindEnum financePeriodExport =
      _$syncRetainedReportCreateDtoReportKindEnum_financePeriodExport;

  static Serializer<SyncRetainedReportCreateDtoReportKindEnum> get serializer =>
      _$syncRetainedReportCreateDtoReportKindEnumSerializer;

  const SyncRetainedReportCreateDtoReportKindEnum._(String name) : super(name);

  static BuiltSet<SyncRetainedReportCreateDtoReportKindEnum> get values =>
      _$syncRetainedReportCreateDtoReportKindEnumValues;
  static SyncRetainedReportCreateDtoReportKindEnum valueOf(String name) =>
      _$syncRetainedReportCreateDtoReportKindEnumValueOf(name);
}
