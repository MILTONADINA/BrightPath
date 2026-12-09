//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'release_operation_row_dto.g.dart';

/// ReleaseOperationRowDto
///
/// Properties:
/// * [catalogueOperationId]
/// * [group]
/// * [requirementId]
/// * [acceptanceId]
/// * [method]
/// * [path] - Route relative to /api/v1; null when no route exists yet
/// * [enabled]
/// * [refusals]
@BuiltValue()
abstract class ReleaseOperationRowDto
    implements Built<ReleaseOperationRowDto, ReleaseOperationRowDtoBuilder> {
  @BuiltValueField(wireName: r'catalogue_operation_id')
  String get catalogueOperationId;

  @BuiltValueField(wireName: r'group')
  ReleaseOperationRowDtoGroupEnum get group;
  // enum groupEnum {  SAAS,  ACCOUNT_IDENTITY,  RELEASE_CONTROL,  };

  @BuiltValueField(wireName: r'requirement_id')
  String get requirementId;

  @BuiltValueField(wireName: r'acceptance_id')
  String get acceptanceId;

  @BuiltValueField(wireName: r'method')
  ReleaseOperationRowDtoMethodEnum? get method;
  // enum methodEnum {  GET,  POST,  };

  /// Route relative to /api/v1; null when no route exists yet
  @BuiltValueField(wireName: r'path')
  String? get path;

  @BuiltValueField(wireName: r'enabled')
  bool get enabled;

  @BuiltValueField(wireName: r'refusals')
  BuiltList<ReleaseOperationRowDtoRefusalsEnum> get refusals;
  // enum refusalsEnum {  NOT_CATALOGUED,  NOT_ENABLED,  GROUP_AUTHORITY_ABSENT,  SIGNED_DECISION_ABSENT,  };

  ReleaseOperationRowDto._();

  factory ReleaseOperationRowDto([
    void updates(ReleaseOperationRowDtoBuilder b),
  ]) = _$ReleaseOperationRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReleaseOperationRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReleaseOperationRowDto> get serializer =>
      _$ReleaseOperationRowDtoSerializer();
}

class _$ReleaseOperationRowDtoSerializer
    implements PrimitiveSerializer<ReleaseOperationRowDto> {
  @override
  final Iterable<Type> types = const [
    ReleaseOperationRowDto,
    _$ReleaseOperationRowDto,
  ];

  @override
  final String wireName = r'ReleaseOperationRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReleaseOperationRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'catalogue_operation_id';
    yield serializers.serialize(
      object.catalogueOperationId,
      specifiedType: const FullType(String),
    );
    yield r'group';
    yield serializers.serialize(
      object.group,
      specifiedType: const FullType(ReleaseOperationRowDtoGroupEnum),
    );
    yield r'requirement_id';
    yield serializers.serialize(
      object.requirementId,
      specifiedType: const FullType(String),
    );
    yield r'acceptance_id';
    yield serializers.serialize(
      object.acceptanceId,
      specifiedType: const FullType(String),
    );
    yield r'method';
    yield object.method == null
        ? null
        : serializers.serialize(
            object.method,
            specifiedType: const FullType.nullable(
              ReleaseOperationRowDtoMethodEnum,
            ),
          );
    yield r'path';
    yield object.path == null
        ? null
        : serializers.serialize(
            object.path,
            specifiedType: const FullType.nullable(String),
          );
    yield r'enabled';
    yield serializers.serialize(
      object.enabled,
      specifiedType: const FullType(bool),
    );
    yield r'refusals';
    yield serializers.serialize(
      object.refusals,
      specifiedType: const FullType(BuiltList, [
        FullType(ReleaseOperationRowDtoRefusalsEnum),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReleaseOperationRowDto object, {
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
    required ReleaseOperationRowDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'catalogue_operation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.catalogueOperationId = valueDes;
          break;
        case r'group':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ReleaseOperationRowDtoGroupEnum,
                    ),
                  )
                  as ReleaseOperationRowDtoGroupEnum;
          result.group = valueDes;
          break;
        case r'requirement_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requirementId = valueDes;
          break;
        case r'acceptance_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.acceptanceId = valueDes;
          break;
        case r'method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      ReleaseOperationRowDtoMethodEnum,
                    ),
                  )
                  as ReleaseOperationRowDtoMethodEnum?;
          if (valueDes == null) continue;
          result.method = valueDes;
          break;
        case r'path':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.path = valueDes;
          break;
        case r'enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.enabled = valueDes;
          break;
        case r'refusals':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ReleaseOperationRowDtoRefusalsEnum),
                    ]),
                  )
                  as BuiltList<ReleaseOperationRowDtoRefusalsEnum>;
          result.refusals.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReleaseOperationRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReleaseOperationRowDtoBuilder();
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

class ReleaseOperationRowDtoGroupEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SAAS')
  static const ReleaseOperationRowDtoGroupEnum SAAS =
      _$releaseOperationRowDtoGroupEnum_SAAS;
  @BuiltValueEnumConst(wireName: r'ACCOUNT_IDENTITY')
  static const ReleaseOperationRowDtoGroupEnum ACCOUNT_IDENTITY =
      _$releaseOperationRowDtoGroupEnum_ACCOUNT_IDENTITY;
  @BuiltValueEnumConst(wireName: r'RELEASE_CONTROL')
  static const ReleaseOperationRowDtoGroupEnum RELEASE_CONTROL =
      _$releaseOperationRowDtoGroupEnum_RELEASE_CONTROL;

  static Serializer<ReleaseOperationRowDtoGroupEnum> get serializer =>
      _$releaseOperationRowDtoGroupEnumSerializer;

  const ReleaseOperationRowDtoGroupEnum._(String name) : super(name);

  static BuiltSet<ReleaseOperationRowDtoGroupEnum> get values =>
      _$releaseOperationRowDtoGroupEnumValues;
  static ReleaseOperationRowDtoGroupEnum valueOf(String name) =>
      _$releaseOperationRowDtoGroupEnumValueOf(name);
}

class ReleaseOperationRowDtoMethodEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'GET')
  static const ReleaseOperationRowDtoMethodEnum GET =
      _$releaseOperationRowDtoMethodEnum_GET;
  @BuiltValueEnumConst(wireName: r'POST')
  static const ReleaseOperationRowDtoMethodEnum POST =
      _$releaseOperationRowDtoMethodEnum_POST;

  static Serializer<ReleaseOperationRowDtoMethodEnum> get serializer =>
      _$releaseOperationRowDtoMethodEnumSerializer;

  const ReleaseOperationRowDtoMethodEnum._(String name) : super(name);

  static BuiltSet<ReleaseOperationRowDtoMethodEnum> get values =>
      _$releaseOperationRowDtoMethodEnumValues;
  static ReleaseOperationRowDtoMethodEnum valueOf(String name) =>
      _$releaseOperationRowDtoMethodEnumValueOf(name);
}

class ReleaseOperationRowDtoRefusalsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NOT_CATALOGUED')
  static const ReleaseOperationRowDtoRefusalsEnum NOT_CATALOGUED =
      _$releaseOperationRowDtoRefusalsEnum_NOT_CATALOGUED;
  @BuiltValueEnumConst(wireName: r'NOT_ENABLED')
  static const ReleaseOperationRowDtoRefusalsEnum NOT_ENABLED =
      _$releaseOperationRowDtoRefusalsEnum_NOT_ENABLED;
  @BuiltValueEnumConst(wireName: r'GROUP_AUTHORITY_ABSENT')
  static const ReleaseOperationRowDtoRefusalsEnum GROUP_AUTHORITY_ABSENT =
      _$releaseOperationRowDtoRefusalsEnum_GROUP_AUTHORITY_ABSENT;
  @BuiltValueEnumConst(wireName: r'SIGNED_DECISION_ABSENT')
  static const ReleaseOperationRowDtoRefusalsEnum SIGNED_DECISION_ABSENT =
      _$releaseOperationRowDtoRefusalsEnum_SIGNED_DECISION_ABSENT;

  static Serializer<ReleaseOperationRowDtoRefusalsEnum> get serializer =>
      _$releaseOperationRowDtoRefusalsEnumSerializer;

  const ReleaseOperationRowDtoRefusalsEnum._(String name) : super(name);

  static BuiltSet<ReleaseOperationRowDtoRefusalsEnum> get values =>
      _$releaseOperationRowDtoRefusalsEnumValues;
  static ReleaseOperationRowDtoRefusalsEnum valueOf(String name) =>
      _$releaseOperationRowDtoRefusalsEnumValueOf(name);
}
