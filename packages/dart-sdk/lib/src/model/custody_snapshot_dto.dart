//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/guardian_custody_link_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'custody_snapshot_dto.g.dart';

/// CustodySnapshotDto
///
/// Properties:
/// * [custodySnapshotRef] - SHA-256 digest of the current custody facts
/// * [guardianCount]
/// * [guardianLinks]
@BuiltValue()
abstract class CustodySnapshotDto
    implements Built<CustodySnapshotDto, CustodySnapshotDtoBuilder> {
  /// SHA-256 digest of the current custody facts
  @BuiltValueField(wireName: r'custody_snapshot_ref')
  String get custodySnapshotRef;

  @BuiltValueField(wireName: r'guardian_count')
  num get guardianCount;

  @BuiltValueField(wireName: r'guardian_links')
  BuiltList<GuardianCustodyLinkDto> get guardianLinks;

  CustodySnapshotDto._();

  factory CustodySnapshotDto([void updates(CustodySnapshotDtoBuilder b)]) =
      _$CustodySnapshotDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CustodySnapshotDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CustodySnapshotDto> get serializer =>
      _$CustodySnapshotDtoSerializer();
}

class _$CustodySnapshotDtoSerializer
    implements PrimitiveSerializer<CustodySnapshotDto> {
  @override
  final Iterable<Type> types = const [CustodySnapshotDto, _$CustodySnapshotDto];

  @override
  final String wireName = r'CustodySnapshotDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CustodySnapshotDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'custody_snapshot_ref';
    yield serializers.serialize(
      object.custodySnapshotRef,
      specifiedType: const FullType(String),
    );
    yield r'guardian_count';
    yield serializers.serialize(
      object.guardianCount,
      specifiedType: const FullType(num),
    );
    yield r'guardian_links';
    yield serializers.serialize(
      object.guardianLinks,
      specifiedType: const FullType(BuiltList, [
        FullType(GuardianCustodyLinkDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CustodySnapshotDto object, {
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
    required CustodySnapshotDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'custody_snapshot_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.custodySnapshotRef = valueDes;
          break;
        case r'guardian_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.guardianCount = valueDes;
          break;
        case r'guardian_links':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(GuardianCustodyLinkDto),
                    ]),
                  )
                  as BuiltList<GuardianCustodyLinkDto>;
          result.guardianLinks.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CustodySnapshotDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CustodySnapshotDtoBuilder();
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
