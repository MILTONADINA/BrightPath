//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'draft_scan_result_dto.g.dart';

/// DraftScanResultDto
///
/// Properties:
/// * [state] - Scanner outcome for a draft awaiting its scan
@BuiltValue()
abstract class DraftScanResultDto
    implements Built<DraftScanResultDto, DraftScanResultDtoBuilder> {
  /// Scanner outcome for a draft awaiting its scan
  @BuiltValueField(wireName: r'state')
  DraftScanResultDtoStateEnum get state;
  // enum stateEnum {  usable,  quarantined,  rejected,  };

  DraftScanResultDto._();

  factory DraftScanResultDto([void updates(DraftScanResultDtoBuilder b)]) =
      _$DraftScanResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DraftScanResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DraftScanResultDto> get serializer =>
      _$DraftScanResultDtoSerializer();
}

class _$DraftScanResultDtoSerializer
    implements PrimitiveSerializer<DraftScanResultDto> {
  @override
  final Iterable<Type> types = const [DraftScanResultDto, _$DraftScanResultDto];

  @override
  final String wireName = r'DraftScanResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DraftScanResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(DraftScanResultDtoStateEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DraftScanResultDto object, {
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
    required DraftScanResultDtoBuilder result,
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
                    specifiedType: const FullType(DraftScanResultDtoStateEnum),
                  )
                  as DraftScanResultDtoStateEnum;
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
  DraftScanResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DraftScanResultDtoBuilder();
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

class DraftScanResultDtoStateEnum extends EnumClass {
  /// Scanner outcome for a draft awaiting its scan
  @BuiltValueEnumConst(wireName: r'usable')
  static const DraftScanResultDtoStateEnum usable =
      _$draftScanResultDtoStateEnum_usable;

  /// Scanner outcome for a draft awaiting its scan
  @BuiltValueEnumConst(wireName: r'quarantined')
  static const DraftScanResultDtoStateEnum quarantined =
      _$draftScanResultDtoStateEnum_quarantined;

  /// Scanner outcome for a draft awaiting its scan
  @BuiltValueEnumConst(wireName: r'rejected')
  static const DraftScanResultDtoStateEnum rejected =
      _$draftScanResultDtoStateEnum_rejected;

  static Serializer<DraftScanResultDtoStateEnum> get serializer =>
      _$draftScanResultDtoStateEnumSerializer;

  const DraftScanResultDtoStateEnum._(String name) : super(name);

  static BuiltSet<DraftScanResultDtoStateEnum> get values =>
      _$draftScanResultDtoStateEnumValues;
  static DraftScanResultDtoStateEnum valueOf(String name) =>
      _$draftScanResultDtoStateEnumValueOf(name);
}
