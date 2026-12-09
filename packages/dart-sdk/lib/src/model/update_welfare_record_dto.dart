//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_welfare_record_dto.g.dart';

/// UpdateWelfareRecordDto
///
/// Properties:
/// * [status] - New case status
/// * [resolvedBy] - Free-text label of who resolved the case.
@BuiltValue()
abstract class UpdateWelfareRecordDto
    implements Built<UpdateWelfareRecordDto, UpdateWelfareRecordDtoBuilder> {
  /// New case status
  @BuiltValueField(wireName: r'status')
  UpdateWelfareRecordDtoStatusEnum get status;
  // enum statusEnum {  open,  monitoring,  resolved,  referred,  };

  /// Free-text label of who resolved the case.
  @BuiltValueField(wireName: r'resolved_by')
  String? get resolvedBy;

  UpdateWelfareRecordDto._();

  factory UpdateWelfareRecordDto([
    void updates(UpdateWelfareRecordDtoBuilder b),
  ]) = _$UpdateWelfareRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateWelfareRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateWelfareRecordDto> get serializer =>
      _$UpdateWelfareRecordDtoSerializer();
}

class _$UpdateWelfareRecordDtoSerializer
    implements PrimitiveSerializer<UpdateWelfareRecordDto> {
  @override
  final Iterable<Type> types = const [
    UpdateWelfareRecordDto,
    _$UpdateWelfareRecordDto,
  ];

  @override
  final String wireName = r'UpdateWelfareRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateWelfareRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(UpdateWelfareRecordDtoStatusEnum),
    );
    if (object.resolvedBy != null) {
      yield r'resolved_by';
      yield serializers.serialize(
        object.resolvedBy,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateWelfareRecordDto object, {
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
    required UpdateWelfareRecordDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpdateWelfareRecordDtoStatusEnum,
                    ),
                  )
                  as UpdateWelfareRecordDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'resolved_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.resolvedBy = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateWelfareRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateWelfareRecordDtoBuilder();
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

class UpdateWelfareRecordDtoStatusEnum extends EnumClass {
  /// New case status
  @BuiltValueEnumConst(wireName: r'open')
  static const UpdateWelfareRecordDtoStatusEnum open =
      _$updateWelfareRecordDtoStatusEnum_open;

  /// New case status
  @BuiltValueEnumConst(wireName: r'monitoring')
  static const UpdateWelfareRecordDtoStatusEnum monitoring =
      _$updateWelfareRecordDtoStatusEnum_monitoring;

  /// New case status
  @BuiltValueEnumConst(wireName: r'resolved')
  static const UpdateWelfareRecordDtoStatusEnum resolved =
      _$updateWelfareRecordDtoStatusEnum_resolved;

  /// New case status
  @BuiltValueEnumConst(wireName: r'referred')
  static const UpdateWelfareRecordDtoStatusEnum referred =
      _$updateWelfareRecordDtoStatusEnum_referred;

  static Serializer<UpdateWelfareRecordDtoStatusEnum> get serializer =>
      _$updateWelfareRecordDtoStatusEnumSerializer;

  const UpdateWelfareRecordDtoStatusEnum._(String name) : super(name);

  static BuiltSet<UpdateWelfareRecordDtoStatusEnum> get values =>
      _$updateWelfareRecordDtoStatusEnumValues;
  static UpdateWelfareRecordDtoStatusEnum valueOf(String name) =>
      _$updateWelfareRecordDtoStatusEnumValueOf(name);
}
