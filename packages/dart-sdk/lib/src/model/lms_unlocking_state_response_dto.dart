//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_unlocking_module_unlock_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_unlocking_state_response_dto.g.dart';

/// LmsUnlockingStateResponseDto
///
/// Properties:
/// * [courseId]
/// * [graphVersion] - 0 when no graph is saved.
/// * [modules]
/// * [viewerCapabilities] - Exact unlocking capability ids the caller currently holds in this school; deny by default (empty when no grant source exists).
@BuiltValue()
abstract class LmsUnlockingStateResponseDto
    implements
        Built<
          LmsUnlockingStateResponseDto,
          LmsUnlockingStateResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'course_id')
  String get courseId;

  /// 0 when no graph is saved.
  @BuiltValueField(wireName: r'graph_version')
  num get graphVersion;

  @BuiltValueField(wireName: r'modules')
  BuiltList<LmsUnlockingModuleUnlockResponseDto> get modules;

  /// Exact unlocking capability ids the caller currently holds in this school; deny by default (empty when no grant source exists).
  @BuiltValueField(wireName: r'viewer_capabilities')
  BuiltList<LmsUnlockingStateResponseDtoViewerCapabilitiesEnum>
  get viewerCapabilities;
  // enum viewerCapabilitiesEnum {  lms.unlocking.graph.write,  lms.unlocking.state.read,  lms.unlocking.override,  };

  LmsUnlockingStateResponseDto._();

  factory LmsUnlockingStateResponseDto([
    void updates(LmsUnlockingStateResponseDtoBuilder b),
  ]) = _$LmsUnlockingStateResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsUnlockingStateResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsUnlockingStateResponseDto> get serializer =>
      _$LmsUnlockingStateResponseDtoSerializer();
}

class _$LmsUnlockingStateResponseDtoSerializer
    implements PrimitiveSerializer<LmsUnlockingStateResponseDto> {
  @override
  final Iterable<Type> types = const [
    LmsUnlockingStateResponseDto,
    _$LmsUnlockingStateResponseDto,
  ];

  @override
  final String wireName = r'LmsUnlockingStateResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsUnlockingStateResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'course_id';
    yield serializers.serialize(
      object.courseId,
      specifiedType: const FullType(String),
    );
    yield r'graph_version';
    yield serializers.serialize(
      object.graphVersion,
      specifiedType: const FullType(num),
    );
    yield r'modules';
    yield serializers.serialize(
      object.modules,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsUnlockingModuleUnlockResponseDto),
      ]),
    );
    yield r'viewer_capabilities';
    yield serializers.serialize(
      object.viewerCapabilities,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsUnlockingStateResponseDtoViewerCapabilitiesEnum),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsUnlockingStateResponseDto object, {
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
    required LmsUnlockingStateResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'course_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.courseId = valueDes;
          break;
        case r'graph_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.graphVersion = valueDes;
          break;
        case r'modules':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsUnlockingModuleUnlockResponseDto),
                    ]),
                  )
                  as BuiltList<LmsUnlockingModuleUnlockResponseDto>;
          result.modules.replace(valueDes);
          break;
        case r'viewer_capabilities':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(
                        LmsUnlockingStateResponseDtoViewerCapabilitiesEnum,
                      ),
                    ]),
                  )
                  as BuiltList<
                    LmsUnlockingStateResponseDtoViewerCapabilitiesEnum
                  >;
          result.viewerCapabilities.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsUnlockingStateResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsUnlockingStateResponseDtoBuilder();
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

class LmsUnlockingStateResponseDtoViewerCapabilitiesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'lms.unlocking.graph.write')
  static const LmsUnlockingStateResponseDtoViewerCapabilitiesEnum
  lmsPeriodUnlockingPeriodGraphPeriodWrite =
      _$lmsUnlockingStateResponseDtoViewerCapabilitiesEnum_lmsPeriodUnlockingPeriodGraphPeriodWrite;
  @BuiltValueEnumConst(wireName: r'lms.unlocking.state.read')
  static const LmsUnlockingStateResponseDtoViewerCapabilitiesEnum
  lmsPeriodUnlockingPeriodStatePeriodRead =
      _$lmsUnlockingStateResponseDtoViewerCapabilitiesEnum_lmsPeriodUnlockingPeriodStatePeriodRead;
  @BuiltValueEnumConst(wireName: r'lms.unlocking.override')
  static const LmsUnlockingStateResponseDtoViewerCapabilitiesEnum
  lmsPeriodUnlockingPeriodOverride =
      _$lmsUnlockingStateResponseDtoViewerCapabilitiesEnum_lmsPeriodUnlockingPeriodOverride;

  static Serializer<LmsUnlockingStateResponseDtoViewerCapabilitiesEnum>
  get serializer =>
      _$lmsUnlockingStateResponseDtoViewerCapabilitiesEnumSerializer;

  const LmsUnlockingStateResponseDtoViewerCapabilitiesEnum._(String name)
    : super(name);

  static BuiltSet<LmsUnlockingStateResponseDtoViewerCapabilitiesEnum>
  get values => _$lmsUnlockingStateResponseDtoViewerCapabilitiesEnumValues;
  static LmsUnlockingStateResponseDtoViewerCapabilitiesEnum valueOf(
    String name,
  ) => _$lmsUnlockingStateResponseDtoViewerCapabilitiesEnumValueOf(name);
}
