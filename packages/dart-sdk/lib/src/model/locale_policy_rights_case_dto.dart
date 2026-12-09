//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/locale_policy_erasure_work_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_rights_case_dto.g.dart';

/// LocalePolicyRightsCaseDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [rightKind]
/// * [state]
/// * [clockOrigin] - Deadline clock origin (server time)
/// * [deadlinePolicyRef] - Reference into the approved legal matrix
/// * [matrixVersion]
/// * [requestCount]
/// * [workItems]
@BuiltValue()
abstract class LocalePolicyRightsCaseDto
    implements
        Built<LocalePolicyRightsCaseDto, LocalePolicyRightsCaseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'right_kind')
  String get rightKind;

  @BuiltValueField(wireName: r'state')
  String get state;

  /// Deadline clock origin (server time)
  @BuiltValueField(wireName: r'clock_origin')
  String get clockOrigin;

  /// Reference into the approved legal matrix
  @BuiltValueField(wireName: r'deadline_policy_ref')
  String? get deadlinePolicyRef;

  @BuiltValueField(wireName: r'matrix_version')
  String? get matrixVersion;

  @BuiltValueField(wireName: r'request_count')
  num get requestCount;

  @BuiltValueField(wireName: r'work_items')
  BuiltList<LocalePolicyErasureWorkItemDto> get workItems;

  LocalePolicyRightsCaseDto._();

  factory LocalePolicyRightsCaseDto([
    void updates(LocalePolicyRightsCaseDtoBuilder b),
  ]) = _$LocalePolicyRightsCaseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicyRightsCaseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicyRightsCaseDto> get serializer =>
      _$LocalePolicyRightsCaseDtoSerializer();
}

class _$LocalePolicyRightsCaseDtoSerializer
    implements PrimitiveSerializer<LocalePolicyRightsCaseDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicyRightsCaseDto,
    _$LocalePolicyRightsCaseDto,
  ];

  @override
  final String wireName = r'LocalePolicyRightsCaseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicyRightsCaseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'right_kind';
    yield serializers.serialize(
      object.rightKind,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'clock_origin';
    yield serializers.serialize(
      object.clockOrigin,
      specifiedType: const FullType(String),
    );
    if (object.deadlinePolicyRef != null) {
      yield r'deadline_policy_ref';
      yield serializers.serialize(
        object.deadlinePolicyRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.matrixVersion != null) {
      yield r'matrix_version';
      yield serializers.serialize(
        object.matrixVersion,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'request_count';
    yield serializers.serialize(
      object.requestCount,
      specifiedType: const FullType(num),
    );
    yield r'work_items';
    yield serializers.serialize(
      object.workItems,
      specifiedType: const FullType(BuiltList, [
        FullType(LocalePolicyErasureWorkItemDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LocalePolicyRightsCaseDto object, {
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
    required LocalePolicyRightsCaseDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'right_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.rightKind = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        case r'clock_origin':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.clockOrigin = valueDes;
          break;
        case r'deadline_policy_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.deadlinePolicyRef = valueDes;
          break;
        case r'matrix_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.matrixVersion = valueDes;
          break;
        case r'request_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.requestCount = valueDes;
          break;
        case r'work_items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LocalePolicyErasureWorkItemDto),
                    ]),
                  )
                  as BuiltList<LocalePolicyErasureWorkItemDto>;
          result.workItems.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LocalePolicyRightsCaseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicyRightsCaseDtoBuilder();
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
