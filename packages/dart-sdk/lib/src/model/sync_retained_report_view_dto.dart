//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sync_retained_report_view_dto.g.dart';

/// SyncRetainedReportViewDto
///
/// Properties:
/// * [reportId]
/// * [reportKind]
/// * [asOfIdentity] - The as-of identity the report was retained under.
/// * [asOfObservedAt]
/// * [expiresAt]
/// * [readAuthority]
/// * [currentDataImplied]
/// * [retentionRuleVersion] - The rule version stored at keep time; null on older rows.
@BuiltValue()
abstract class SyncRetainedReportViewDto
    implements
        Built<SyncRetainedReportViewDto, SyncRetainedReportViewDtoBuilder> {
  @BuiltValueField(wireName: r'reportId')
  String get reportId;

  @BuiltValueField(wireName: r'reportKind')
  String get reportKind;

  /// The as-of identity the report was retained under.
  @BuiltValueField(wireName: r'asOfIdentity')
  String get asOfIdentity;

  @BuiltValueField(wireName: r'asOfObservedAt')
  DateTime get asOfObservedAt;

  @BuiltValueField(wireName: r'expiresAt')
  DateTime get expiresAt;

  @BuiltValueField(wireName: r'readAuthority')
  SyncRetainedReportViewDtoReadAuthorityEnum get readAuthority;
  // enum readAuthorityEnum {  NOT_RENEWED,  };

  @BuiltValueField(wireName: r'currentDataImplied')
  bool get currentDataImplied;

  /// The rule version stored at keep time; null on older rows.
  @BuiltValueField(wireName: r'retentionRuleVersion')
  num? get retentionRuleVersion;

  SyncRetainedReportViewDto._();

  factory SyncRetainedReportViewDto(
          [void updates(SyncRetainedReportViewDtoBuilder b)]) =
      _$SyncRetainedReportViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SyncRetainedReportViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SyncRetainedReportViewDto> get serializer =>
      _$SyncRetainedReportViewDtoSerializer();
}

class _$SyncRetainedReportViewDtoSerializer
    implements PrimitiveSerializer<SyncRetainedReportViewDto> {
  @override
  final Iterable<Type> types = const [
    SyncRetainedReportViewDto,
    _$SyncRetainedReportViewDto
  ];

  @override
  final String wireName = r'SyncRetainedReportViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SyncRetainedReportViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reportId';
    yield serializers.serialize(
      object.reportId,
      specifiedType: const FullType(String),
    );
    yield r'reportKind';
    yield serializers.serialize(
      object.reportKind,
      specifiedType: const FullType(String),
    );
    yield r'asOfIdentity';
    yield serializers.serialize(
      object.asOfIdentity,
      specifiedType: const FullType(String),
    );
    yield r'asOfObservedAt';
    yield serializers.serialize(
      object.asOfObservedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'expiresAt';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'readAuthority';
    yield serializers.serialize(
      object.readAuthority,
      specifiedType: const FullType(SyncRetainedReportViewDtoReadAuthorityEnum),
    );
    yield r'currentDataImplied';
    yield serializers.serialize(
      object.currentDataImplied,
      specifiedType: const FullType(bool),
    );
    yield r'retentionRuleVersion';
    yield object.retentionRuleVersion == null
        ? null
        : serializers.serialize(
            object.retentionRuleVersion,
            specifiedType: const FullType.nullable(num),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    SyncRetainedReportViewDto object, {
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
    required SyncRetainedReportViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reportId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reportId = valueDes;
          break;
        case r'reportKind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reportKind = valueDes;
          break;
        case r'asOfIdentity':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.asOfIdentity = valueDes;
          break;
        case r'asOfObservedAt':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.asOfObservedAt = valueDes;
          break;
        case r'expiresAt':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'readAuthority':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(SyncRetainedReportViewDtoReadAuthorityEnum),
          ) as SyncRetainedReportViewDtoReadAuthorityEnum;
          result.readAuthority = valueDes;
          break;
        case r'currentDataImplied':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.currentDataImplied = valueDes;
          break;
        case r'retentionRuleVersion':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.retentionRuleVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SyncRetainedReportViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SyncRetainedReportViewDtoBuilder();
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

class SyncRetainedReportViewDtoReadAuthorityEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NOT_RENEWED')
  static const SyncRetainedReportViewDtoReadAuthorityEnum NOT_RENEWED =
      _$syncRetainedReportViewDtoReadAuthorityEnum_NOT_RENEWED;

  static Serializer<SyncRetainedReportViewDtoReadAuthorityEnum>
      get serializer => _$syncRetainedReportViewDtoReadAuthorityEnumSerializer;

  const SyncRetainedReportViewDtoReadAuthorityEnum._(String name) : super(name);

  static BuiltSet<SyncRetainedReportViewDtoReadAuthorityEnum> get values =>
      _$syncRetainedReportViewDtoReadAuthorityEnumValues;
  static SyncRetainedReportViewDtoReadAuthorityEnum valueOf(String name) =>
      _$syncRetainedReportViewDtoReadAuthorityEnumValueOf(name);
}
