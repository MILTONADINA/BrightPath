//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'disposed_verify_mismatch_dto.g.dart';

/// DisposedVerifyMismatchDto
///
/// Properties:
/// * [flag]
/// * [disposalId] - Completed (DISPOSED) disposal
/// * [assetId]
/// * [organizationId] - School leaf of the asset
/// * [currentStatus] - Current asset status contradicting the disposal
@BuiltValue()
abstract class DisposedVerifyMismatchDto
    implements
        Built<DisposedVerifyMismatchDto, DisposedVerifyMismatchDtoBuilder> {
  @BuiltValueField(wireName: r'flag')
  DisposedVerifyMismatchDtoFlagEnum get flag;
  // enum flagEnum {  DISPOSED_VERIFY,  };

  /// Completed (DISPOSED) disposal
  @BuiltValueField(wireName: r'disposal_id')
  String get disposalId;

  @BuiltValueField(wireName: r'asset_id')
  String get assetId;

  /// School leaf of the asset
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Current asset status contradicting the disposal
  @BuiltValueField(wireName: r'current_status')
  String? get currentStatus;

  DisposedVerifyMismatchDto._();

  factory DisposedVerifyMismatchDto(
          [void updates(DisposedVerifyMismatchDtoBuilder b)]) =
      _$DisposedVerifyMismatchDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DisposedVerifyMismatchDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DisposedVerifyMismatchDto> get serializer =>
      _$DisposedVerifyMismatchDtoSerializer();
}

class _$DisposedVerifyMismatchDtoSerializer
    implements PrimitiveSerializer<DisposedVerifyMismatchDto> {
  @override
  final Iterable<Type> types = const [
    DisposedVerifyMismatchDto,
    _$DisposedVerifyMismatchDto
  ];

  @override
  final String wireName = r'DisposedVerifyMismatchDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DisposedVerifyMismatchDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'flag';
    yield serializers.serialize(
      object.flag,
      specifiedType: const FullType(DisposedVerifyMismatchDtoFlagEnum),
    );
    yield r'disposal_id';
    yield serializers.serialize(
      object.disposalId,
      specifiedType: const FullType(String),
    );
    yield r'asset_id';
    yield serializers.serialize(
      object.assetId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'current_status';
    yield object.currentStatus == null
        ? null
        : serializers.serialize(
            object.currentStatus,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    DisposedVerifyMismatchDto object, {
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
    required DisposedVerifyMismatchDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'flag':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DisposedVerifyMismatchDtoFlagEnum),
          ) as DisposedVerifyMismatchDtoFlagEnum;
          result.flag = valueDes;
          break;
        case r'disposal_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.disposalId = valueDes;
          break;
        case r'asset_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.assetId = valueDes;
          break;
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'current_status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.currentStatus = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DisposedVerifyMismatchDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DisposedVerifyMismatchDtoBuilder();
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

class DisposedVerifyMismatchDtoFlagEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DISPOSED_VERIFY')
  static const DisposedVerifyMismatchDtoFlagEnum DISPOSED_VERIFY =
      _$disposedVerifyMismatchDtoFlagEnum_DISPOSED_VERIFY;

  static Serializer<DisposedVerifyMismatchDtoFlagEnum> get serializer =>
      _$disposedVerifyMismatchDtoFlagEnumSerializer;

  const DisposedVerifyMismatchDtoFlagEnum._(String name) : super(name);

  static BuiltSet<DisposedVerifyMismatchDtoFlagEnum> get values =>
      _$disposedVerifyMismatchDtoFlagEnumValues;
  static DisposedVerifyMismatchDtoFlagEnum valueOf(String name) =>
      _$disposedVerifyMismatchDtoFlagEnumValueOf(name);
}
